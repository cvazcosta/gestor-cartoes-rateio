import type { Config, Context } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "../../db/index.js";
import {
  cards,
  householdBills,
  paymentStatuses,
  people,
  purchases,
  settings,
} from "../../db/schema.js";

function hashPin(pin: string): string {
  return createHash("sha256").update(pin.trim()).digest("hex");
}

async function getStoredPinHash(): Promise<string | null> {
  const envPin = Netlify.env.get("APP_PIN");
  if (envPin && envPin.trim()) {
    return hashPin(envPin);
  }

  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, "app_pin_hash"));

  return row ? row.value : null;
}

export default async (req: Request, _context: Context): Promise<Response> => {
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, ""); // remove trailing slash
  const method = req.method.toUpperCase();

  // 1. Rota de status de autenticação
  if (pathname === "/api/auth/status" && method === "GET") {
    const storedHash = await getStoredPinHash();
    if (!storedHash) {
      return Response.json({ configured: false, authenticated: false });
    }

    const clientPin = req.headers.get("x-app-pin");
    const authenticated = Boolean(clientPin && hashPin(clientPin) === storedHash);
    return Response.json({ configured: true, authenticated });
  }

  // 2. Rota de configuração inicial do PIN
  if (pathname === "/api/auth/setup" && method === "POST") {
    const storedHash = await getStoredPinHash();
    if (storedHash) {
      return Response.json(
        { error: "O PIN já está configurado neste sistema." },
        { status: 400 },
      );
    }

    const body = (await req.json().catch(() => null)) as { pin?: string } | null;
    const pin = body?.pin?.trim();
    if (!pin || pin.length < 4 || pin.length > 32) {
      return Response.json(
        { error: "O PIN deve ter entre 4 e 32 caracteres." },
        { status: 400 },
      );
    }

    const newHash = hashPin(pin);
    await db
      .insert(settings)
      .values({
        key: "app_pin_hash",
        value: newHash,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: newHash, updatedAt: new Date() },
      });

    return Response.json({ success: true, message: "PIN configurado com sucesso." });
  }

  // 3. Rota de verificação do PIN
  if (pathname === "/api/auth/verify" && method === "POST") {
    const storedHash = await getStoredPinHash();
    if (!storedHash) {
      return Response.json(
        { error: "PIN ainda não foi configurado.", configured: false },
        { status: 428 },
      );
    }

    const body = (await req.json().catch(() => null)) as { pin?: string } | null;
    const pin = body?.pin?.trim();
    if (!pin || hashPin(pin) !== storedHash) {
      return Response.json(
        { error: "PIN incorreto.", success: false },
        { status: 401 },
      );
    }

    return Response.json({ success: true });
  }

  // 4. Verificação de autorização obrigatória para as demais rotas
  const storedHash = await getStoredPinHash();
  if (!storedHash) {
    return Response.json(
      {
        error: "PIN não configurado. Por favor, configure o PIN inicial.",
        needsSetup: true,
      },
      { status: 428 },
    );
  }

  const clientPin = req.headers.get("x-app-pin");
  if (!clientPin || hashPin(clientPin) !== storedHash) {
    return Response.json(
      { error: "Acesso não autorizado. PIN incorreto ou ausente." },
      { status: 401 },
    );
  }

  // 5. GET /api/data - Obter todos os dados do banco
  if (pathname === "/api/data" && method === "GET") {
    const [allPeople, allCards, allPurchases, allBills, allStatuses] =
      await Promise.all([
        db.select().from(people).orderBy(people.nome),
        db.select().from(cards).orderBy(cards.apelido),
        db.select().from(purchases),
        db.select().from(householdBills),
        db.select().from(paymentStatuses),
      ]);

    const paymentStatusesMap: Record<string, string> = {};
    for (const item of allStatuses) {
      paymentStatusesMap[item.id] = item.status;
    }

    return Response.json({
      people: allPeople.map((p) => ({ id: p.id, nome: p.nome })),
      cards: allCards.map((c) => ({
        id: c.id,
        apelido: c.apelido,
        ...(c.titular ? { titular: c.titular } : {}),
        diaFechamento: c.diaFechamento,
        diaVencimento: c.diaVencimento,
      })),
      purchases: allPurchases.map((p) => ({
        id: p.id,
        descricao: p.descricao,
        cardId: p.cardId,
        personId: p.personId,
        dataCompra: p.dataCompra,
        valorTotal: Number(p.valorTotal),
        parcelas: p.parcelas,
      })),
      householdBills: allBills.map((b) => ({
        id: b.id,
        description: b.description,
        dueDay: b.dueDay,
        amount: Number(b.amount),
        personId: b.personId,
        monthKey: b.monthKey,
      })),
      paymentStatuses: paymentStatusesMap,
    });
  }

  // 6. POST /api/sync - Sincronização ou importação completa
  if (pathname === "/api/sync" && method === "POST") {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return Response.json({ error: "Payload inválido." }, { status: 400 });
    }

    const {
      people: inPeople = [],
      cards: inCards = [],
      purchases: inPurchases = [],
      householdBills: inBills = [],
      paymentStatuses: inStatuses = {},
    } = body as {
      people?: Array<{ id: string; nome: string }>;
      cards?: Array<{
        id: string;
        apelido: string;
        titular?: string;
        diaFechamento: number;
        diaVencimento: number;
      }>;
      purchases?: Array<{
        id: string;
        descricao: string;
        cardId: string;
        personId: string;
        dataCompra: string;
        valorTotal: number;
        parcelas: number;
      }>;
      householdBills?: Array<{
        id: string;
        description: string;
        dueDay: number;
        amount: number;
        personId: string;
        monthKey: string;
      }>;
      paymentStatuses?: Record<string, string>;
    };

    await db.transaction(async (tx) => {
      // Limpa registros antigos
      await tx.delete(purchases);
      await tx.delete(householdBills);
      await tx.delete(paymentStatuses);
      await tx.delete(cards);
      await tx.delete(people);

      // Insere participantes
      if (inPeople.length > 0) {
        await tx.insert(people).values(
          inPeople.map((p) => ({
            id: p.id.trim(),
            nome: p.nome.trim(),
            updatedAt: new Date(),
          })),
        );
      }

      // Insere cartões
      if (inCards.length > 0) {
        await tx.insert(cards).values(
          inCards.map((c) => ({
            id: c.id.trim(),
            apelido: c.apelido.trim(),
            titular: c.titular ? c.titular.trim() : null,
            diaFechamento: c.diaFechamento,
            diaVencimento: c.diaVencimento,
            updatedAt: new Date(),
          })),
        );
      }

      // Insere compras
      if (inPurchases.length > 0) {
        await tx.insert(purchases).values(
          inPurchases.map((p) => ({
            id: p.id.trim(),
            descricao: p.descricao.trim(),
            cardId: p.cardId.trim(),
            personId: p.personId.trim(),
            dataCompra: p.dataCompra.trim(),
            valorTotal: String(Math.round(p.valorTotal * 100) / 100),
            parcelas: p.parcelas,
            updatedAt: new Date(),
          })),
        );
      }

      // Insere contas da casa
      if (inBills.length > 0) {
        await tx.insert(householdBills).values(
          inBills.map((b) => ({
            id: b.id.trim(),
            description: b.description.trim(),
            dueDay: b.dueDay,
            amount: String(Math.round(b.amount * 100) / 100),
            personId: b.personId.trim(),
            monthKey: b.monthKey.trim(),
            updatedAt: new Date(),
          })),
        );
      }

      // Insere status de pagamento
      const statusEntries = Object.entries(inStatuses);
      if (statusEntries.length > 0) {
        await tx.insert(paymentStatuses).values(
          statusEntries.map(([key, status]) => {
            const [monthKey = "", personId = ""] = key.split(":");
            return {
              id: key,
              monthKey,
              personId,
              status: status === "pago" ? "pago" : "pendente",
              updatedAt: new Date(),
            };
          }),
        );
      }
    });

    return Response.json({ success: true, message: "Dados sincronizados com o banco." });
  }

  // 7. CRUD - Cards
  if (pathname === "/api/cards" && method === "POST") {
    const body = await req.json();
    const [created] = await db
      .insert(cards)
      .values({
        id: body.id,
        apelido: body.apelido.trim(),
        titular: body.titular?.trim() || null,
        diaFechamento: body.diaFechamento,
        diaVencimento: body.diaVencimento,
        updatedAt: new Date(),
      })
      .returning();
    return Response.json(created, { status: 201 });
  }

  const cardMatch = pathname.match(/^\/api\/cards\/([^/]+)$/);
  if (cardMatch) {
    const cardId = cardMatch[1];
    if (method === "PUT") {
      const body = await req.json();
      const [updated] = await db
        .update(cards)
        .set({
          apelido: body.apelido.trim(),
          titular: body.titular?.trim() || null,
          diaFechamento: body.diaFechamento,
          diaVencimento: body.diaVencimento,
          updatedAt: new Date(),
        })
        .where(eq(cards.id, cardId))
        .returning();
      return Response.json(updated);
    }
    if (method === "DELETE") {
      await db.delete(cards).where(eq(cards.id, cardId));
      return new Response(null, { status: 204 });
    }
  }

  // 8. CRUD - People
  if (pathname === "/api/people" && method === "POST") {
    const body = await req.json();
    const [created] = await db
      .insert(people)
      .values({
        id: body.id,
        nome: body.nome.trim(),
        updatedAt: new Date(),
      })
      .returning();
    return Response.json(created, { status: 201 });
  }

  const personMatch = pathname.match(/^\/api\/people\/([^/]+)$/);
  if (personMatch) {
    const personId = personMatch[1];
    if (method === "PUT") {
      const body = await req.json();
      const [updated] = await db
        .update(people)
        .set({
          nome: body.nome.trim(),
          updatedAt: new Date(),
        })
        .where(eq(people.id, personId))
        .returning();
      return Response.json(updated);
    }
    if (method === "DELETE") {
      await db.delete(people).where(eq(people.id, personId));
      return new Response(null, { status: 204 });
    }
  }

  // 9. CRUD - Purchases
  if (pathname === "/api/purchases" && method === "POST") {
    const body = await req.json();
    const [created] = await db
      .insert(purchases)
      .values({
        id: body.id,
        descricao: body.descricao.trim(),
        cardId: body.cardId,
        personId: body.personId,
        dataCompra: body.dataCompra,
        valorTotal: String(Math.round(body.valorTotal * 100) / 100),
        parcelas: body.parcelas,
        updatedAt: new Date(),
      })
      .returning();
    return Response.json(
      { ...created, valorTotal: Number(created.valorTotal) },
      { status: 201 },
    );
  }

  const purchaseMatch = pathname.match(/^\/api\/purchases\/([^/]+)$/);
  if (purchaseMatch) {
    const purchaseId = purchaseMatch[1];
    if (method === "PUT") {
      const body = await req.json();
      const [updated] = await db
        .update(purchases)
        .set({
          descricao: body.descricao.trim(),
          cardId: body.cardId,
          personId: body.personId,
          dataCompra: body.dataCompra,
          valorTotal: String(Math.round(body.valorTotal * 100) / 100),
          parcelas: body.parcelas,
          updatedAt: new Date(),
        })
        .where(eq(purchases.id, purchaseId))
        .returning();
      return Response.json({
        ...updated,
        valorTotal: Number(updated.valorTotal),
      });
    }
    if (method === "DELETE") {
      await db.delete(purchases).where(eq(purchases.id, purchaseId));
      return new Response(null, { status: 204 });
    }
  }

  // 10. CRUD - Household Bills
  if (pathname === "/api/household-bills" && method === "POST") {
    const body = await req.json();
    const [created] = await db
      .insert(householdBills)
      .values({
        id: body.id,
        description: body.description.trim(),
        dueDay: body.dueDay,
        amount: String(Math.round(body.amount * 100) / 100),
        personId: body.personId,
        monthKey: body.monthKey,
        updatedAt: new Date(),
      })
      .returning();
    return Response.json(
      { ...created, amount: Number(created.amount) },
      { status: 201 },
    );
  }

  const billMatch = pathname.match(/^\/api\/household-bills\/([^/]+)$/);
  if (billMatch) {
    const billId = billMatch[1];
    if (method === "PUT") {
      const body = await req.json();
      const [updated] = await db
        .update(householdBills)
        .set({
          description: body.description.trim(),
          dueDay: body.dueDay,
          amount: String(Math.round(body.amount * 100) / 100),
          personId: body.personId,
          monthKey: body.monthKey,
          updatedAt: new Date(),
        })
        .where(eq(householdBills.id, billId))
        .returning();
      return Response.json({
        ...updated,
        amount: Number(updated.amount),
      });
    }
    if (method === "DELETE") {
      await db.delete(householdBills).where(eq(householdBills.id, billId));
      return new Response(null, { status: 204 });
    }
  }

  // 11. Toggle Payment Status
  if (pathname === "/api/payment-status/toggle" && method === "POST") {
    const body = (await req.json()) as {
      periodKey: string; // "YYYY-MM"
      personId: string;
    };
    const id = `${body.periodKey}:${body.personId}`;

    const [existing] = await db
      .select()
      .from(paymentStatuses)
      .where(eq(paymentStatuses.id, id));

    const nextStatus = existing?.status === "pago" ? "pendente" : "pago";

    await db
      .insert(paymentStatuses)
      .values({
        id,
        monthKey: body.periodKey,
        personId: body.personId,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: paymentStatuses.id,
        set: { status: nextStatus, updatedAt: new Date() },
      });

    return Response.json({ id, status: nextStatus });
  }

  return new Response("Not Found", { status: 404 });
};

export const config: Config = {
  path: "/api/*",
};
