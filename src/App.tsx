import { useEffect, useState } from 'react';
import { AppShell } from './components';
import {
  CardsPeopleView,
  ReportsView,
  SummaryView,
  TransactionsView,
} from './features';
import {
  addCardToData,
  addPersonToData,
  loadStorageData,
  removeCardFromData,
  removePersonFromData,
  saveStorageData,
  updateCardInData,
  updatePersonInData,
} from './storage';
import type { AppStorageData, Card, MonthYear, Person, TabId } from './types';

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
        <SummaryView selectedPeriod={storageData.selectedPeriod} />
      )}
      {activeTab === 'transactions' && (
        <TransactionsView selectedPeriod={storageData.selectedPeriod} />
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
