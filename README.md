# Gestor de Cartões & Rateio Familiar

Aplicação web local-first para controle de cartões de crédito e rateio de despesas familiares.

## Stack

- **React 19** + **TypeScript** (`strict: true`)
- **Vite** para bundling e desenvolvimento
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- Persistência local via **Web Storage API (`localStorage`)** com serialização **JSON**

### Sistema Visual Base

- Fundo principal: `slate-50`
- Superfícies / Cards: `bg-white border-slate-200`
- Destaque primário: `indigo-600`
- Cores semânticas discretas: `emerald-*`, `amber-*`, `rose-*`
- Áreas numéricas com `tabular-nums` para alinhamento consistente de valores e datas

## Arquitetura de Pastas

```text
src/
├── types/        # Contratos de tipos TypeScript (domínio, UI e schema de armazenamento)
├── domain/       # Regras puras e utilitários sem dependência de React (datas, moeda)
├── storage/      # Camada de persistência localStorage + serialização JSON
├── components/   # Shell da aplicação, seletor global de Mês/Ano e componentes base de UI
└── features/     # Módulos funcionais por aba (summary, transactions, cards-people, reports)
```

### Abas do Shell Principal

- **Resumo do Mês**: visão consolidada da competência selecionada no seletor global.
- **Lançamentos**: área destinada ao registro e consulta de despesas do período.
- **Cartões & Pessoas**: CRUD completo de cartões (com validação de dias entre 1 e 31) e participantes do rateio.
- **Relatórios**: área destinada a visões analíticas e backup em JSON.

### Modelos de Domínio e Repositório (`src/types/` e `src/storage/`)

- **`Card`**: `{ id, apelido, titular?, diaFechamento, diaVencimento }` — apenas metadados operacionais não sensíveis, com `diaFechamento` e `diaVencimento` inteiros entre `1` e `31`.
- **`Person`**: `{ id, nome }` — participante do rateio familiar.
- **`Purchase`**: `{ id, descricao, cardId, personId, dataCompra, valorTotal, parcelas }` — compra vinculada a um cartão e a uma pessoa (`parcelas = 1` para à vista).
- **`PaymentStatus` (`paymentStatuses`)**: mapa indexado pela chave `"YYYY-MM:personId"` com valores `'pago' | 'pendente'` (padrão `'pendente'`), persistido em `localStorage` para controle mensal de quitação por pessoa.
- **Repositório `localStorage` (`src/storage/localStorage.ts`)**: funções puras e imutáveis para leitura, sanitização, CRUD e alternância de status de pagamento (`parseStorageJson`, `loadStorageData`, `saveStorageData`, `togglePersonPaymentStatusInData`, etc.), com tratamento seguro de JSON corrompido (descarta entradas inválidas e retorna estado inicial válido sem lançar exceções).

### Regras de Parcelamento e Competência (`src/domain/installments.ts`)

Funções puras aplicáveis tanto a compras à vista (`parcelas = 1`, incluindo recorrentes lançadas manualmente no mês) quanto a compras parceladas (`N > 1`):

1. **Competência da 1ª parcela (`resolveFirstInstallmentPeriod`)**:
   - Se `diaCompra <= diaFechamento`, a parcela 1 cai no mesmo mês/ano da compra.
   - Se `diaCompra > diaFechamento`, a parcela 1 cai no mês seguinte (`stepMonthYear(mesCompra, +1)`).
2. **Alocação exata de centavos (`splitAmountInInstallments`)**:
   - O cálculo é feito em centavos inteiros: `totalCentavos = Math.round(valorTotal * 100)`.
   - Parcelas `1` a `N - 1` recebem `baseCentavos = Math.floor(totalCentavos / N)`.
   - A última parcela (`N`) recebe `baseCentavos + (totalCentavos - baseCentavos * N)`, garantindo que a soma das parcelas feche exatamente com `valorTotal`.
3. **Parcelas vigentes em um Mês/Ano (`getInstallmentForPeriod` e `getActiveInstallmentsForPeriod`)**:
   - Calcula `offset = indiceMes(competenciaAlvo) - indiceMes(primeiraCompetencia)`.
   - Quando `0 <= offset < N`, a parcela está vigente com `parcelaAtual = offset + 1`, `totalParcelas = N`, `faltam = N - parcelaAtual` e `valorParcela = parcelas[offset]`.

## Decisão de Persistência: `localStorage` + JSON (sem CSV)

A aplicação adota exclusivamente **`localStorage` + exportação/importação em JSON**:

- **Preservação de estrutura**: o formato JSON mantém tipos, relacionamentos (cartões, pessoas, rateios) e `schemaVersion` para futuras migrações sem perda de fidelidade.
- **Sem CSV**: arquivos CSV achatam estruturas relacionais, dificultam versionamento de schema e introduzem ambiguidades de formatação regional (separadores decimais, encoding e datas).
- **Operação 100% local**: os dados permanecem no navegador do usuário, sem dependência de backend ou envio para servidores externos.

### Formato do Backup (`.json` Versionado)

Para migração entre navegadores, a aba **Relatórios** (área de dados) oferece exportação e importação de arquivo `.json` versionado (`src/storage/backup.ts`):

```json
{
  "app": "gestor-cartoes-rateio",
  "backupVersion": 1,
  "exportedAt": "2026-12-18T13:46:48.000Z",
  "data": {
    "schemaVersion": 1,
    "updatedAt": "2026-12-18T13:46:48.000Z",
    "selectedPeriod": { "month": 12, "year": 2026 },
    "cards": [],
    "people": []
  }
}
```

- **Validação estrutural na importação**: `parseBackupJson` verifica identificador `app`, `backupVersion`, `schemaVersion`, `selectedPeriod` e a integridade de todos os registros em `cards` e `people`. Arquivos inválidos são rejeitados sem alterar os dados atuais.
- **Confirmação explícita**: antes de sobrescrever o `localStorage`, a interface exibe um resumo do backup (versão, data de exportação, quantidade de cartões e pessoas) e exige confirmação do usuário.

## Regras de Segurança (Sem Dados Sensíveis de Cartão)

É **estritamente proibido** coletar, processar ou armazenar dados sensíveis de pagamento:

- Nunca armazenar número completo do cartão (PAN).
- Nunca armazenar código de segurança (CVV/CVC), data de validade, senha ou tokens bancários.
- Os registros de cartão devem conter apenas **metadados operacionais não sensíveis**: apelido identificador, titular opcional, dia de fechamento e dia de vencimento.

## Fluxo de Commits

Utilizar **Conventional Commits** com commits pequenos, atômicos e restritos ao escopo da tarefa:

- `feat:` nova funcionalidade ou módulo de interface
- `fix:` correção de bug
- `refactor:` refatoração sem alteração de comportamento
- `docs:` atualização de documentação (ex.: `README.md`)
- `chore:` ajustes de configuração ou manutenção

Exemplo de fluxo:

```bash
git checkout -b feat/nome-da-tarefa
# alterações focadas no escopo
git add <arquivos>
git commit -m "feat: descrever alteração objetivamente"
```

## Como Executar e Testar Localmente

### Pré-requisitos

- **Node.js** (v20+ recomendado) e **npm**

Caso ainda não tenha o Node.js instalado (ou utilize uma versão antiga via `apt`), recomenda-se instalar via **nvm**:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
# Recarregue o shell (ou reabra o terminal) e instale a versão LTS:
source ~/.bashrc
nvm install --lts
```

### Passos

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Inicie o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

3. Acesse a URL exibida no terminal (por padrão `http://localhost:5173`).

4. (Opcional) Para validar a compilação TypeScript e o bundle de produção:

   ```bash
   npm run build
   ```
