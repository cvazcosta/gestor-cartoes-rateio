import { useCallback, useEffect, useState } from 'react';
import {
  apiAddCard,
  apiAddHouseholdBill,
  apiAddPerson,
  apiAddPurchase,
  apiDeleteCard,
  apiDeleteHouseholdBill,
  apiDeletePerson,
  apiDeletePurchase,
  apiTogglePaymentStatus,
  apiUpdateCard,
  apiUpdateHouseholdBill,
  apiUpdatePerson,
  apiUpdatePurchase,
  clearStoredPin,
  fetchAuthStatus,
  fetchDatabaseData,
  setStoredPin,
  setupInitialPin,
  syncAllDataToDatabase,
  verifyPin,
} from './api/databaseApi';
import { AppShell, PinModal } from './components';
import {
  CardsPeopleView,
  HouseholdBillsView,
  ReportsView,
  SummaryView,
  TransactionsView,
} from './features';
import {
  addCardToData,
  addHouseholdBillToData,
  addPersonToData,
  addPurchaseToData,
  generateEntityId,
  loadStorageData,
  removeCardFromData,
  removeHouseholdBillFromData,
  removePersonFromData,
  removePurchaseFromData,
  saveStorageData,
  togglePersonPaymentStatusInData,
  updateCardInData,
  updateHouseholdBillInData,
  updatePersonInData,
  updatePurchaseInData,
} from './storage';
import type {
  AppStorageData,
  Card,
  HouseholdBill,
  MonthYear,
  Person,
  Purchase,
  TabId,
} from './types';

type AuthScreenMode = 'none' | 'setup' | 'login';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('summary');
  const [storageData, setStorageData] = useState<AppStorageData>(() => loadStorageData());
  const [authScreen, setAuthScreen] = useState<AuthScreenMode>('none');
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'offline'>('checking');

  const checkServerAuth = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      if (!status.configured) {
        setAuthScreen('setup');
        setDbStatus('checking');
      } else if (status.authenticated) {
        setAuthScreen('none');
        setDbStatus('connected');
        try {
          const remote = await fetchDatabaseData();
          setStorageData((prev) => ({
            ...prev,
            people: remote.people,
            cards: remote.cards,
            purchases: remote.purchases,
            householdBills: remote.householdBills,
            paymentStatuses: remote.paymentStatuses,
          }));
        } catch (err) {
          console.error('Falha ao carregar dados da nuvem:', err);
        }
      } else {
        setAuthScreen('login');
        setDbStatus('checking');
      }
    } catch (err) {
      console.warn('API não acessível, operando em cache local:', err);
      setDbStatus('offline');
      setAuthScreen('none');
    }
  }, []);

  useEffect(() => {
    checkServerAuth();
  }, [checkServerAuth]);

  useEffect(() => {
    saveStorageData(storageData);
  }, [storageData]);

  const handlePinSetup = async (pin: string) => {
    const res = await setupInitialPin(pin);
    if (!res.success) {
      throw new Error(res.error || 'Erro ao cadastrar PIN');
    }
    setStoredPin(pin);
    setDbStatus('connected');
    setAuthScreen('none');

    const hasLocal =
      storageData.people.length > 0 ||
      storageData.cards.length > 0 ||
      storageData.purchases.length > 0 ||
      storageData.householdBills.length > 0;

    if (hasLocal) {
      try {
        await syncAllDataToDatabase(storageData);
      } catch (err) {
        console.error('Erro ao sincronizar dados locais com o banco:', err);
      }
    }
  };

  const handlePinLogin = async (pin: string) => {
    const res = await verifyPin(pin);
    if (!res.success) {
      throw new Error(res.error || 'PIN incorreto');
    }
    setStoredPin(pin);
    setDbStatus('connected');
    setAuthScreen('none');

    try {
      const remote = await fetchDatabaseData();
      setStorageData((prev) => ({
        ...prev,
        people: remote.people,
        cards: remote.cards,
        purchases: remote.purchases,
        householdBills: remote.householdBills,
        paymentStatuses: remote.paymentStatuses,
      }));
    } catch (err) {
      console.error('Erro ao carregar dados do banco:', err);
    }
  };

  const handleLock = () => {
    clearStoredPin();
    setAuthScreen('login');
  };

  const handlePeriodChange = (selectedPeriod: MonthYear) => {
    setStorageData((prev) => ({
      ...prev,
      selectedPeriod,
    }));
  };

  const handleAddCard = (input: Omit<Card, 'id'>) => {
    const id = generateEntityId();
    const next = addCardToData(storageData, input, id);
    const created = next.cards.find((c) => c.id === id);
    setStorageData(next);
    if (created && dbStatus === 'connected') {
      apiAddCard(created).catch((err) => console.error(err));
    }
  };

  const handleUpdateCard = (card: Card) => {
    setStorageData((prev) => updateCardInData(prev, card));
    if (dbStatus === 'connected') {
      apiUpdateCard(card).catch((err) => console.error(err));
    }
  };

  const handleDeleteCard = (cardId: string) => {
    setStorageData((prev) => removeCardFromData(prev, cardId));
    if (dbStatus === 'connected') {
      apiDeleteCard(cardId).catch((err) => console.error(err));
    }
  };

  const handleAddPerson = (input: Omit<Person, 'id'>) => {
    const id = generateEntityId();
    const next = addPersonToData(storageData, input, id);
    const created = next.people.find((p) => p.id === id);
    setStorageData(next);
    if (created && dbStatus === 'connected') {
      apiAddPerson(created).catch((err) => console.error(err));
    }
  };

  const handleUpdatePerson = (person: Person) => {
    setStorageData((prev) => updatePersonInData(prev, person));
    if (dbStatus === 'connected') {
      apiUpdatePerson(person).catch((err) => console.error(err));
    }
  };

  const handleDeletePerson = (personId: string) => {
    setStorageData((prev) => removePersonFromData(prev, personId));
    if (dbStatus === 'connected') {
      apiDeletePerson(personId).catch((err) => console.error(err));
    }
  };

  const handleAddPurchase = (input: Omit<Purchase, 'id'>) => {
    const id = generateEntityId();
    const next = addPurchaseToData(storageData, input, id);
    const created = next.purchases.find((p) => p.id === id);
    setStorageData(next);
    if (created && dbStatus === 'connected') {
      apiAddPurchase(created).catch((err) => console.error(err));
    }
  };

  const handleUpdatePurchase = (purchase: Purchase) => {
    setStorageData((prev) => updatePurchaseInData(prev, purchase));
    if (dbStatus === 'connected') {
      apiUpdatePurchase(purchase).catch((err) => console.error(err));
    }
  };

  const handleDeletePurchase = (purchaseId: string) => {
    setStorageData((prev) => removePurchaseFromData(prev, purchaseId));
    if (dbStatus === 'connected') {
      apiDeletePurchase(purchaseId).catch((err) => console.error(err));
    }
  };

  const handleAddHouseholdBill = (input: Omit<HouseholdBill, 'id'>) => {
    const id = generateEntityId();
    const next = addHouseholdBillToData(storageData, input, id);
    const created = next.householdBills.find((b) => b.id === id);
    setStorageData(next);
    if (created && dbStatus === 'connected') {
      apiAddHouseholdBill(created).catch((err) => console.error(err));
    }
  };

  const handleUpdateHouseholdBill = (bill: HouseholdBill) => {
    setStorageData((prev) => updateHouseholdBillInData(prev, bill));
    if (dbStatus === 'connected') {
      apiUpdateHouseholdBill(bill).catch((err) => console.error(err));
    }
  };

  const handleDeleteHouseholdBill = (billId: string) => {
    setStorageData((prev) => removeHouseholdBillFromData(prev, billId));
    if (dbStatus === 'connected') {
      apiDeleteHouseholdBill(billId).catch((err) => console.error(err));
    }
  };

  const handleTogglePersonPaymentStatus = (personId: string) => {
    setStorageData((prev) =>
      togglePersonPaymentStatusInData(prev, prev.selectedPeriod, personId),
    );
    if (dbStatus === 'connected') {
      const mm = String(storageData.selectedPeriod.month).padStart(2, '0');
      const periodKey = `${storageData.selectedPeriod.year}-${mm}`;
      apiTogglePaymentStatus(periodKey, personId).catch((err) => console.error(err));
    }
  };

  const handleImportData = (nextData: AppStorageData) => {
    setStorageData(nextData);
    if (dbStatus === 'connected') {
      syncAllDataToDatabase(nextData).catch((err) => console.error(err));
    }
  };

  const hasLocalData =
    storageData.people.length > 0 ||
    storageData.cards.length > 0 ||
    storageData.purchases.length > 0 ||
    storageData.householdBills.length > 0;

  return (
    <>
      {authScreen === 'setup' && (
        <PinModal
          mode="setup"
          onSuccess={handlePinSetup}
          hasLocalDataToMigrate={hasLocalData}
        />
      )}

      {authScreen === 'login' && (
        <PinModal mode="login" onSuccess={handlePinLogin} />
      )}

      <AppShell
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedPeriod={storageData.selectedPeriod}
        onPeriodChange={handlePeriodChange}
        dbStatus={dbStatus}
        onLock={authScreen === 'none' ? handleLock : undefined}
      >
        {activeTab === 'summary' && (
          <SummaryView
            selectedPeriod={storageData.selectedPeriod}
            purchases={storageData.purchases}
            householdBills={storageData.householdBills}
            cards={storageData.cards}
            people={storageData.people}
            paymentStatuses={storageData.paymentStatuses}
            onTogglePersonPaymentStatus={handleTogglePersonPaymentStatus}
          />
        )}
        {activeTab === 'transactions' && (
          <TransactionsView
            selectedPeriod={storageData.selectedPeriod}
            purchases={storageData.purchases}
            cards={storageData.cards}
            people={storageData.people}
            onAddPurchase={handleAddPurchase}
            onUpdatePurchase={handleUpdatePurchase}
            onDeletePurchase={handleDeletePurchase}
          />
        )}
        {activeTab === 'household-bills' && (
          <HouseholdBillsView
            selectedPeriod={storageData.selectedPeriod}
            householdBills={storageData.householdBills}
            people={storageData.people}
            onAddBill={handleAddHouseholdBill}
            onUpdateBill={handleUpdateHouseholdBill}
            onDeleteBill={handleDeleteHouseholdBill}
          />
        )}
        {activeTab === 'cards-people' && (
          <CardsPeopleView
            cards={storageData.cards}
            people={storageData.people}
            onAddCard={handleAddCard}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={handleDeleteCard}
            onAddPerson={handleAddPerson}
            onUpdatePerson={handleUpdatePerson}
            onDeletePerson={handleDeletePerson}
          />
        )}
        {activeTab === 'reports' && (
          <ReportsView storageData={storageData} onImportData={handleImportData} />
        )}
      </AppShell>
    </>
  );
}

export default App;
