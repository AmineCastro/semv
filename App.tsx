// Le client Supabase est désormais initialisé directement dans apiService.ts.
// Cela rend la connexion plus fiable et évite les erreurs de configuration.

import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import LotManagement from './components/LotManagement';
// FIX: Changed import of QualityControl from default to named to match its export in QualityControl.tsx.
import { QualityControl } from './components/QualityControl';
import SeedRequests from './components/SeedRequests';
import StationNeeds from './components/StationNeeds';
import EvaluationProgram from './components/EvaluationProgram';
import StockExits from './components/Distribution';
import { Page, MockData, NotificationType, Role } from './types';
import SpeciesManagement from './components/SpeciesManagement';
import ProviderManagement from './components/ProviderManagement';
import SrsManagement from './components/SrsManagement';
import SeedTreatment from './components/SeedTreatment';
import RegionManagement from './components/RegionManagement';
import { fetchAllData } from './services/apiService';
import Spinner from './components/shared/Spinner';
import Notification from './components/shared/Notification';
import LoginScreen from './components/LoginScreen';
import StockEntries from './components/StockEntries';
import StockMovements from './components/StockMovements';
import StockUpdate from './components/Inventory';
import SeedStandManagement from './components/SeedStandManagement';
// FIX: Changed import to a default import. GisManagement.tsx will be fixed to provide a default export.
import GisManagement from './components/GisManagement';
import Reporting from './components/Reporting';
// FIX: Changed import to default as it is exported as default in the component. The original error was due to compilation errors in Purchases.tsx.
import Purchases from './components/Purchases';
import ImplementationTracking from './components/ImplementationTracking';
import ProvenanceManagement from './components/ProvenanceManagement';
import StockStatus from './components/StockStatus';


const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [data, setData] = useState<MockData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<NotificationType | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<Role>(null);

  const reloadData = async () => {
      try {
          setLoading(true);
          const freshData = await fetchAllData();
          setData(freshData);
          setError(null);
      } catch (err: any) {
          setError(`Failed to load application data from database: ${err.message}`);
          showNotification({ type: 'error', message: "Erreur de chargement des données." });
          console.error(err);
      } finally {
          setLoading(false);
      }
  };

  useEffect(() => {
    if (currentUserRole) {
        reloadData();
    }
  }, [currentUserRole]);

  const showNotification = (notificationDetails: NotificationType) => {
    setNotification(notificationDetails);
    setTimeout(() => {
      setNotification(null);
    }, 4000); // Hide after 4 seconds
  };
  
  const handleLogout = () => {
    setCurrentUserRole(null);
    setData(null);
    setCurrentPage('dashboard');
  };

  const renderContent = () => {
    if (loading && !data) { // Show initial loader only
        return (
            <div className="flex justify-center items-center w-full h-full">
                <Spinner />
                <p className="ml-4 text-slate-600">Chargement des données de l'application...</p>
            </div>
        );
    }

    if (error || !data) {
        return <div className="text-center text-red-500 font-semibold p-8">{error || 'Aucune donnée disponible.'}</div>;
    }

    switch (currentPage) {
      case 'dashboard':
        return <Dashboard data={data} currentUserRole={currentUserRole!} />;
      case 'seed-requests':
        return <SeedRequests data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification} />;
      case 'purchases-management':
        return <Purchases data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification} />;
      case 'implementation-tracking':
        return <ImplementationTracking data={data} reloadData={reloadData} showNotification={showNotification} />;
      case 'station-needs':
        return <StationNeeds data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification} />;
      case 'evaluation-program':
        return <EvaluationProgram data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification}/>;
      case 'harvest-and-lots':
        return <LotManagement data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification} />;
      case 'seed-treatment':
        return <SeedTreatment data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification}/>;
      case 'quality-control':
        return <QualityControl data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification}/>;
      case 'stock-entries':
        return <StockEntries data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification}/>;
      case 'stock-exits':
        return <StockExits data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification} />;
      case 'stock-update':
        return <StockUpdate data={data} reloadData={reloadData} currentUserRole={currentUserRole!} showNotification={showNotification} />;
      case 'stock-movements':
        return <StockMovements data={data} currentUserRole={currentUserRole!} />;
      case 'stock-status':
        return <StockStatus data={data} currentUserRole={currentUserRole!} />;
      case 'reporting':
        return <Reporting data={data} currentUserRole={currentUserRole!} />;
      case 'species-management':
        return <SpeciesManagement data={data} reloadData={reloadData} showNotification={showNotification} />;
      case 'region-management':
        return <RegionManagement data={data} reloadData={reloadData} showNotification={showNotification} />;
      case 'provenance-management':
        return <ProvenanceManagement data={data} reloadData={reloadData} showNotification={showNotification} />;
      case 'provider-management':
        return <ProviderManagement data={data} reloadData={reloadData} showNotification={showNotification} />;
      case 'seed-stand-management':
        return <SeedStandManagement data={data} reloadData={reloadData} showNotification={showNotification} />;
      case 'srs-management':
        return <SrsManagement />;
      case 'gis-management':
        return <GisManagement data={data} reloadData={reloadData} showNotification={showNotification} />;
      default:
        return <Dashboard data={data} currentUserRole={currentUserRole!} />;
    }
  };

  if (!currentUserRole) {
      return <LoginScreen onLogin={setCurrentUserRole} />;
  }

  return (
    <div className="flex flex-col h-screen bg-slate-100 font-sans">
      <Sidebar 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage}
        currentUserRole={currentUserRole}
        onLogout={handleLogout}
      />
      <main className="flex-1 overflow-y-auto p-6 lg:p-8 relative">
        {loading && <div className="absolute top-4 right-4 z-10"><Spinner /></div>}
        <Notification notification={notification} />
        {renderContent()}
      </main>
    </div>
  );
};

export default App;