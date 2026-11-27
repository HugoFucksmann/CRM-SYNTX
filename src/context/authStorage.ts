import { LEGACY_PII_STORAGE_KEYS as STORAGE_KEYS } from '../services/serviceHelpers';

export const ACCOUNT_NOT_REGISTERED_MESSAGE =
  'Tu cuenta no está registrada o habilitada en el CRM. Contactá a un administrador.';
export const PROFILE_VERIFICATION_ERROR_MESSAGE =
  'No se pudo verificar tu cuenta en el CRM. Intentá nuevamente o contactá a un administrador.';

export const CRM_DATA_STORAGE_KEYS: string[] = [
  ...Object.values(STORAGE_KEYS),
  'crm_read_notifications_ids_v1',
  'crm_automation_logs_v1',
  'crm_local_folder_name',
  'crm_contactos_email_prefs_v1',
];

export const CRM_PII_STORAGE_KEYS: string[] = CRM_DATA_STORAGE_KEYS.filter(
  key => key !== 'crm_read_notifications_ids_v1'
);

export function purgeLegacyPiiStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    for (const key of CRM_PII_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
}

export function clearCrmClientStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    for (const key of CRM_DATA_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
}
