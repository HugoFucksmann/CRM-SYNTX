import React, { createContext, useContext, useState, useEffect } from 'react';
import { safeGetStorage, safeGetStorageJson, safeSetStorage, safeSetStorageJson } from '../lib/utils';

interface QuickCreateContextOptions {
  contactId?: string;
  dealId?: string;
  empresaId?: string;
}

interface CRMContextValue {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
  toggleSidebar: () => void;
  quickCreateType: 'empresa' | 'contacto' | 'proyecto' | 'negocio' | 'tarea' | 'nota' | 'actividad' | 'reunion' | 'llamada' | 'documento' | null;
  openQuickCreate: (
    type: 'empresa' | 'contacto' | 'proyecto' | 'negocio' | 'tarea' | 'nota' | 'actividad' | 'reunion' | 'llamada' | 'documento',
    context?: QuickCreateContextOptions
  ) => void;
  closeQuickCreate: () => void;
  selectedContactForModal?: string;
  selectedDealForModal?: string;
  selectedEmpresaForModal?: string;
  setSelectedContacto?: (id: string | undefined) => void;
  setSelectedDeal?: (id: string | undefined) => void;
  setSelectedEmpresa?: (id: string | undefined) => void;
}

const CRMContext = createContext<CRMContextValue | null>(null);

export function CRMProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<'dark' | 'light'>(() => {
    const saved = safeGetStorage('crm_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
      document.body.classList.add('light');
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    } else {
      document.documentElement.classList.remove('light');
      document.body.classList.remove('light');
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    }
    safeSetStorage('crm_theme', theme);
  }, [theme]);

  const setTheme = (newTheme: 'dark' | 'light') => {
    setThemeState(newTheme);
  };

  const toggleTheme = () => {
    setThemeState(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(() => {
    return safeGetStorageJson<boolean>('crm_sidebar_collapsed', false);
  });

  const [quickCreateType, setQuickCreateType] = useState<CRMContextValue['quickCreateType']>(null);
  const [selectedContactForModal, setSelectedContactForModal] = useState<string | undefined>(undefined);
  const [selectedDealForModal, setSelectedDealForModal] = useState<string | undefined>(undefined);
  const [selectedEmpresaForModal, setSelectedEmpresaForModal] = useState<string | undefined>(undefined);

  const setSidebarCollapsed = (value: boolean | ((prev: boolean) => boolean)) => {
    setSidebarCollapsedState(prev => {
      const next = typeof value === 'function' ? value(prev) : value;
      safeSetStorageJson('crm_sidebar_collapsed', next);
      return next;
    });
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => !prev);
  };

  const openQuickCreate: CRMContextValue['openQuickCreate'] = (type, context) => {
    if (context !== undefined) {
      setSelectedContactForModal(context.contactId);
      setSelectedDealForModal(context.dealId);
      setSelectedEmpresaForModal(context.empresaId);
    }
    setQuickCreateType(type);
  };

  const setSelectedContacto = (id: string | undefined) => {
    setSelectedContactForModal(id);
  };

  const setSelectedDeal = (id: string | undefined) => {
    setSelectedDealForModal(id);
  };

  const setSelectedEmpresa = (id: string | undefined) => {
    setSelectedEmpresaForModal(id);
  };

  const closeQuickCreate = () => {
    setQuickCreateType(null);
    setSelectedContactForModal(undefined);
    setSelectedDealForModal(undefined);
    setSelectedEmpresaForModal(undefined);
  };

  return (
    <CRMContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
        quickCreateType,
        openQuickCreate,
        closeQuickCreate,
        selectedContactForModal,
        selectedDealForModal,
        selectedEmpresaForModal,
        setSelectedContacto,
        setSelectedDeal,
        setSelectedEmpresa,
      }}
    >
      {children}
    </CRMContext.Provider>
  );
}

export function useCRM() {
  const context = useContext(CRMContext);
  if (!context) {
    throw new Error('useCRM must be used within a CRMProvider');
  }
  return context;
}
