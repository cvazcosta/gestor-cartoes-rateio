import { useEffect, useState } from 'react';
import { AppShell } from './components';
import {
  CardsPeopleView,
  ReportsView,
  SummaryView,
  TransactionsView,
} from './features';
import { loadStorageData, saveStorageData } from './storage';
import type { AppStorageData, MonthYear, TabId } from './types';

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
      {activeTab === 'cards-people' && <CardsPeopleView />}
      {activeTab === 'reports' && (
        <ReportsView selectedPeriod={storageData.selectedPeriod} />
      )}
    </AppShell>
  );
}

export default App;
