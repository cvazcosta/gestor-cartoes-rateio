import { useEffect, useState } from 'react';
import { AppShell } from './components';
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

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('summary');
  const [storageData, setStorageData] = useState<AppStorageData>(() => loadStorageData());

  useEffect(() => {
    saveStorageData(storageData);
  }, [storageData]);

  const handlePeriodChange = (selectedPeriod: MonthYear) => {
    setStorageData((prev) => ({
      ...prev,
      selectedPeriod,
    }));
  };

  const handleAddCard = (input: Omit<Card, 'id'>) => {
    setStorageData((prev) => addCardToData(prev, input));
  };

  const handleUpdateCard = (card: Card) => {
    setStorageData((prev) => updateCardInData(prev, card));
  };

  const handleDeleteCard = (cardId: string) => {
    setStorageData((prev) => removeCardFromData(prev, cardId));
  };

  const handleAddPerson = (input: Omit<Person, 'id'>) => {
    setStorageData((prev) => addPersonToData(prev, input));
  };

  const handleUpdatePerson = (person: Person) => {
    setStorageData((prev) => updatePersonInData(prev, person));
  };

  const handleDeletePerson = (personId: string) => {
    setStorageData((prev) => removePersonFromData(prev, personId));
  };

  const handleAddPurchase = (input: Omit<Purchase, 'id'>) => {
    setStorageData((prev) => addPurchaseToData(prev, input));
  };

  const handleUpdatePurchase = (purchase: Purchase) => {
    setStorageData((prev) => updatePurchaseInData(prev, purchase));
  };

  const handleDeletePurchase = (purchaseId: string) => {
    setStorageData((prev) => removePurchaseFromData(prev, purchaseId));
  };

  const handleAddHouseholdBill = (input: Omit<HouseholdBill, 'id'>) => {
    setStorageData((prev) => addHouseholdBillToData(prev, input));
  };

  const handleUpdateHouseholdBill = (bill: HouseholdBill) => {
    setStorageData((prev) => updateHouseholdBillInData(prev, bill));
  };

  const handleDeleteHouseholdBill = (billId: string) => {
    setStorageData((prev) => removeHouseholdBillFromData(prev, billId));
  };

  const handleTogglePersonPaymentStatus = (personId: string) => {
    setStorageData((prev) =>
      togglePersonPaymentStatusInData(prev, prev.selectedPeriod, personId),
    );
  };

  const handleImportData = (nextData: AppStorageData) => {
    setStorageData(nextData);
  };

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      selectedPeriod={storageData.selectedPeriod}
      onPeriodChange={handlePeriodChange}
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
  );
}

export default App;
