import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { safeGetStorage, safeGetStorageJson, safeSetStorage, safeSetStorageJson } from '../lib/utils';

interface QuickCreateContextOptions {
  contactId?: string;
  dealId?: string;
  empresaId?: string;
}

type QuickCreateType =
  | 'empresa'
  | 'contacto'
  | 'proyecto'
  | 'negocio'
  | 'tarea'
  | 'nota'
  | 'actividad'
  | 'reunion'
  | 'llamada'
  | 'documento'
  | null;

interface CRMThemeContextValue {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
}

interface CRMSidebarContextValue {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
  toggleSidebar: () => void;
}

interface CRMModalStateContextValue {
  quickCreateType: QuickCreateType;
  selectedContactForModal?: string;
  selectedDealForModal?: string;
  selectedEmpresaForModal?: string;
}

interface CRMActionsContextValue {
  openQuickCreate: (
    type: Exclude<QuickCreateType, null>,
    context?: QuickCreateContextOptions
  ) => void;
  closeQuickCreate: () => void;
  setSelectedContacto: (id: string | undefined) => void;
  setSelectedDeal: (id: string | undefined) => void;
  setSelectedEmpresa: (id: string | undefined) => void;
}

interface CRMContextValue
  extends CRMThemeContextValue,
    CRMSidebarContextValue,
    CRMModalStateContextValue,
    CRMActionsContextValue {}

const CRMThemeContext = createContext<CRMThemeContextValue | null>(null);
const CRMSidebarContext = createContext<CRMSidebarContextValue | null>(null);
const CRMModalStateContext = createContext<CRMModalStateContextValue | null>(null);
const CRMActionsContext = createContext<CRMActionsContextValue | null>(null);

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

  const setTheme = useCallback((newTheme: 'dark' | 'light') => {
    setThemeState(newTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState(prev => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(() => {
    return safeGetStorageJson<boolean>('crm_sidebar_collapsed', false);
  });

  const [quickCreateType, setQuickCreateType] = useState<QuickCreateType>(null);
  const [selectedContactForModal, setSelectedContactForModal] = useState<string | undefined>(undefined);
  const [selectedDealForModal, setSelectedDealForModal] = useState<string | undefined>(undefined);
  const [selectedEmpresaForModal, setSelectedEmpresaForModal] = useState<string | undefined>(undefined);

  const setSidebarCollapsed = useCallback((value: boolean | ((prev: boolean) => boolean)) => {
    setSidebarCollapsedState(prev => {
      const next = typeof value === 'function' ? value(prev) : value;
      safeSetStorageJson('crm_sidebar_collapsed', next);
      return next;
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(prev => !prev);
  }, [setSidebarCollapsed]);

  const openQuickCreate: CRMActionsContextValue['openQuickCreate'] = useCallback((type, context) => {
    if (context !== undefined) {
      setSelectedContactForModal(context.contactId);
      setSelectedDealForModal(context.dealId);
      setSelectedEmpresaForModal(context.empresaId);
    }
    setQuickCreateType(type);
  }, []);

  const setSelectedContacto = useCallback((id: string | undefined) => {
    setSelectedContactForModal(id);
  }, []);

  const setSelectedDeal = useCallback((id: string | undefined) => {
    setSelectedDealForModal(id);
  }, []);

  const setSelectedEmpresa = useCallback((id: string | undefined) => {
    setSelectedEmpresaForModal(id);
  }, []);

  const closeQuickCreate = useCallback(() => {
    setQuickCreateType(null);
    setSelectedContactForModal(undefined);
    setSelectedDealForModal(undefined);
    setSelectedEmpresaForModal(undefined);
  }, []);

  const themeValue = useMemo<CRMThemeContextValue>(
    () => ({ theme, toggleTheme, setTheme }),
    [theme, toggleTheme, setTheme]
  );

  const sidebarValue = useMemo<CRMSidebarContextValue>(
    () => ({ sidebarCollapsed, setSidebarCollapsed, toggleSidebar }),
    [sidebarCollapsed, setSidebarCollapsed, toggleSidebar]
  );

  const modalStateValue = useMemo<CRMModalStateContextValue>(
    () => ({
      quickCreateType,
      selectedContactForModal,
      selectedDealForModal,
      selectedEmpresaForModal,
    }),
    [quickCreateType, selectedContactForModal, selectedDealForModal, selectedEmpresaForModal]
  );

  const actionsValue = useMemo<CRMActionsContextValue>(
    () => ({
      openQuickCreate,
      closeQuickCreate,
      setSelectedContacto,
      setSelectedDeal,
      setSelectedEmpresa,
    }),
    [openQuickCreate, closeQuickCreate, setSelectedContacto, setSelectedDeal, setSelectedEmpresa]
  );

  return (
    <CRMActionsContext.Provider value={actionsValue}>
      <CRMThemeContext.Provider value={themeValue}>
        <CRMSidebarContext.Provider value={sidebarValue}>
          <CRMModalStateContext.Provider value={modalStateValue}>
            {children}
          </CRMModalStateContext.Provider>
        </CRMSidebarContext.Provider>
      </CRMThemeContext.Provider>
    </CRMActionsContext.Provider>
  );
}

export function useCRMTheme() {
  const context = useContext(CRMThemeContext);
  if (!context) {
    throw new Error('useCRMTheme must be used within a CRMProvider');
  }
  return context;
}

export function useCRMSidebar() {
  const context = useContext(CRMSidebarContext);
  if (!context) {
    throw new Error('useCRMSidebar must be used within a CRMProvider');
  }
  return context;
}

export function useCRMModalState() {
  const context = useContext(CRMModalStateContext);
  if (!context) {
    throw new Error('useCRMModalState must be used within a CRMProvider');
  }
  return context;
}

export function useCRMActions() {
  const context = useContext(CRMActionsContext);
  if (!context) {
    throw new Error('useCRMActions must be used within a CRMProvider');
  }
  return context;
}

export function useCRM(): CRMContextValue {
  const themeCtx = useCRMTheme();
  const sidebarCtx = useCRMSidebar();
  const modalStateCtx = useCRMModalState();
  const actionsCtx = useCRMActions();
  return useMemo<CRMContextValue>(
    () => ({
      ...themeCtx,
      ...sidebarCtx,
      ...modalStateCtx,
      ...actionsCtx,
    }),
    [themeCtx, sidebarCtx, modalStateCtx, actionsCtx]
  );
}
