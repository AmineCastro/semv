

import React, { useState, useEffect, useRef } from 'react';
import type { Page, Role } from '../types';

interface SidebarProps {
  currentPage: Page;
  setCurrentPage: (page: Page) => void;
  currentUserRole: Role;
  onLogout: () => void;
}

const SeedIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-sky-200" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM3 9a7 7 0 1112.33 4.93l-1.41 1.41A5 5 0 109 5.07V3a8.001 8.001 0 00-6 6z" clipRule="evenodd" />
        <path d="M10.5 10a.5.5 0 01.5.5v3a.5.5 0 01-1 0v-3a.5.5 0 01.5-.5z" />
        <path d="M10 10a.5.5 0 00-1 0v3a.5.5 0 001 0v-3z" />
    </svg>
);


const DropdownMenu: React.FC<{
  title: string;
  items: { icon: React.ReactNode; label: string; page: Page }[];
  currentPage: Page;
  setCurrentPage: (page: Page) => void;
}> = ({ title, items, currentPage, setCurrentPage }) => {
  const [isOpen, setIsOpen] = useState(false);
  const isActive = items.some(item => item.page === currentPage);
  const timeoutRef = useRef<number | null>(null);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 200); // A small delay to allow moving mouse into the dropdown
  };

  return (
    <div className="relative" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <button className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-sky-800 text-white' : 'text-sky-100 hover:bg-sky-600 hover:text-white'}`}>
        <span>{title}</span>
        <ChevronIcon isOpen={isOpen} />
      </button>
      {isOpen && (
        <div className="absolute z-20 mt-1 w-60 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 focus:outline-none">
          <ul className="py-1">
            {items.map(item => (
              <li
                key={item.page}
                onClick={() => {
                  setCurrentPage(item.page);
                  setIsOpen(false);
                }}
                className={`flex items-center w-full text-left px-4 py-2 text-sm cursor-pointer ${
                  currentPage === item.page
                    ? 'bg-sky-100 text-sky-800'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="mr-3 text-sky-600">{item.icon}</span>
                {item.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};


const Sidebar: React.FC<SidebarProps> = ({ currentPage, setCurrentPage, currentUserRole, onLogout }) => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  const dashboardItem: { icon: React.ReactNode; label: string; page: Page } = {
      icon: <DashboardIcon />,
      label: 'Tableau de bord',
      page: 'dashboard',
  };

  const workflowItems: { icon: React.ReactNode; label: string; page: Page }[] = [
    { icon: <NeedsIcon />, label: 'Demande de semences', page: 'seed-requests' },
    { icon: <StationNeedsIcon />, label: 'Programme de récolte', page: 'station-needs' },
    { icon: <ProgramIcon />, label: 'Prog. Éval. Fructification', page: 'evaluation-program' },
    { icon: <LotIcon />, label: 'Gestion des Récoltes', page: 'harvest-and-lots' },
    { icon: <TreatmentIcon />, label: 'Traitement Semences', page: 'seed-treatment' },
    { icon: <QualityIcon />, label: 'Contrôle Qualité', page: 'quality-control' },
  ];

  const commandesItems: { icon: React.ReactNode; label: string; page: Page }[] = [
    { icon: <PurchaseIcon />, label: 'Gestion des Achats', page: 'purchases-management' },
    { icon: <ImplementationIcon />, label: 'Suivi Mise en Oeuvre', page: 'implementation-tracking' },
  ];
  
  const operationsStockItems: { icon: React.ReactNode; label: string; page: Page }[] = [
    { icon: <StockEntryIcon />, label: 'Entrées en Stock', page: 'stock-entries' },
    { icon: <StockExitIcon />, label: 'Sorties de Stock', page: 'stock-exits' },
    { icon: <StockUpdateIcon />, label: 'Mise à jour Manuelle', page: 'stock-update' },
  ];
  
  const consultationStockItems: { icon: React.ReactNode; label: string; page: Page }[] = [
      { icon: <StockStatusIcon />, label: 'Situation du Stock', page: 'stock-status' },
      { icon: <StockMovementIcon />, label: 'Mouvements de Stock', page: 'stock-movements' },
      { icon: <ReportingIcon />, label: 'Rapports & Analyses', page: 'reporting' },
  ];

  const managementItems: { icon: React.ReactNode; label: string; page: Page }[] = [
    { icon: <SpeciesManagementIcon />, label: 'Espèces', page: 'species-management' },
    { icon: <RegionIcon />, label: 'Régions', page: 'region-management' },
    { icon: <ProvenanceIcon />, label: 'Provenances', page: 'provenance-management' },
    { icon: <SeedStandIcon />, label: 'Peuplements Sem.', page: 'seed-stand-management' },
    { icon: <ProviderIcon />, label: 'Prestataires', page: 'provider-management' },
    { icon: <SrsIcon />, label: 'SRS', page: 'srs-management' },
    { icon: <GisIcon />, label: 'Gestion SIG', page: 'gis-management' },
  ];

  const isDashboardActive = currentPage === 'dashboard';

  return (
    <header className="bg-sky-700 text-white flex items-center justify-between px-4 shadow-md h-16 z-10">
      {/* Left section: Logo and Title */}
      <div className="flex items-center">
        <SeedIcon />
        <h1 className="text-xl font-bold ml-2 text-sky-50 hidden sm:block">Semences Pro</h1>
      </div>

      {/* Center section: Navigation Menus */}
      <nav className="flex items-center space-x-1">
         <button 
            onClick={() => setCurrentPage(dashboardItem.page)}
            className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isDashboardActive 
                ? 'bg-sky-800 text-white' 
                : 'text-sky-100 hover:bg-sky-600 hover:text-white'
            }`}
          >
          <span className="mr-2">{dashboardItem.icon}</span>
          {dashboardItem.label}
        </button>

        <DropdownMenu title="Flux de Travail" items={workflowItems} currentPage={currentPage} setCurrentPage={setCurrentPage} />
        <DropdownMenu title="Achats" items={commandesItems} currentPage={currentPage} setCurrentPage={setCurrentPage} />
        <DropdownMenu title="Opérations Stock" items={operationsStockItems} currentPage={currentPage} setCurrentPage={setCurrentPage} />
        <DropdownMenu title="Consultation Stock" items={consultationStockItems} currentPage={currentPage} setCurrentPage={setCurrentPage} />
        <DropdownMenu title="Paramètres" items={managementItems} currentPage={currentPage} setCurrentPage={setCurrentPage} />
      </nav>

      {/* Right section: User Menu */}
      <div className="relative" ref={userMenuRef}>
        <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="flex items-center px-3 py-2 rounded-full text-sm font-medium transition-colors bg-sky-600 hover:bg-sky-500">
          <UserIcon />
          <span className="hidden md:block ml-2 mr-1">{currentUserRole}</span>
          <ChevronIcon isOpen={userMenuOpen} />
        </button>
        {userMenuOpen && (
          <div className="absolute right-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 focus:outline-none">
            <div className="py-1">
              <div className="px-4 py-2 text-sm text-slate-500">
                  <p className="font-semibold">Connecté en tant que:</p>
                  <p className="font-bold text-slate-800">{currentUserRole}</p>
              </div>
              <div className="border-t border-slate-100"></div>
              <button 
                onClick={() => {
                  onLogout();
                  setUserMenuOpen(false);
                }}
                className="w-full text-left flex items-center px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
              >
                  <LogoutIcon />
                  <span className="ml-2">Déconnexion</span>
              </button>
              <div className="border-t border-slate-100"></div>
              <div className="px-4 py-2 text-xs text-slate-400">
                  <p>&copy; 2024 Geo-Solutions</p>
                  <p>Version 1.3.0</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

// --- ICONS ---
const UserIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>);
const ProvenanceIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 20l-4.95-6.05a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" /></svg>);
const ImplementationIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" /><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" /></svg>);
const PurchaseIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" /></svg>);
const StockEntryIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"></path></svg>);
const StockExitIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"></path></svg>);
const StockUpdateIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>);
const StockMovementIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h5M20 20v-5h-5M4 20h5v-5M20 4h-5v5"></path></svg>);
const StockStatusIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 8h.01M12 12h.01M12 16h.01M9 12h.01M9 16h.01" /></svg>);
const ReportingIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6M9 11l3-3 3 3m0 0l-3 3-3-3"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17H7A2 2 0 015 15V7a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2h-2"></path></svg>);
const LogoutIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" /></svg>);
const SeedStandIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 11c0 3.517-1.009 6.789-2.731 9.566l-2.73-9.566A4.5 4.5 0 0112 11z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 11c0-4.418 4.03-8 9-8s9 3.582 9 8-4.03 8-9 8-9-3.582-9-8z"></path></svg>);
const RegionIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6H8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9"></path></svg>);
const TreatmentIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 12a5 5 0 015-5 5 5 0 015 5v0a5 5 0 01-5 5 5 5 0 01-5-5v0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>);
const ChevronIcon = ({ isOpen }: { isOpen: boolean }) => (<svg className={`w-4 h-4 ml-1 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>);
const DashboardIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>);
const LotIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>);
const QualityIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>);
const NeedsIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>);
const ProgramIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path></svg>);
const SpeciesManagementIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.828 7.172a4 4 0 00-5.656 0M9.172 16.828a4 4 0 005.656 0M9 12a2 2 0 104 0 2 2 0 00-4 0z"></path></svg>);
const ProviderIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.653-.124-1.28-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.653.124-1.28.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>);
const SrsIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>);
const GisIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 16.382V5.618a1 1 0 00-1.447-.894L15 7m-6 10V7m0 0L3 4m6 3l6-3m0 0l6 3"></path></svg>);
const StationNeedsIcon = () => (<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h6m2 4h-8m4-11a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>);

export default Sidebar;