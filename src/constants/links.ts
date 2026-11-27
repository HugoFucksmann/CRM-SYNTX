const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

const getEnvLink = (key: string, fallback: string): string => {
  const val = env[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
};

/**
 * Enlaces por defecto configurables mediante variables de entorno en `.env`
 * (`VITE_DEFAULT_CALCOM_LINK`, `VITE_DEFAULT_MEETING_LINK`,
 * `VITE_DEFAULT_DRIVE_LINK`) o ajustando los valores de respaldo siguientes.
 */
export const DEFAULT_CRM_LINKS = {
  // URL base de tu agenda en Cal.com (reemplazar TU-USUARIO)
  calcom_link: getEnvLink('VITE_DEFAULT_CALCOM_LINK', 'https://cal.com/TU-USUARIO/discovery-call'),
  // Sala de videollamada por defecto si el proyecto no tiene una asignada
  link_reunion: getEnvLink('VITE_DEFAULT_MEETING_LINK', 'https://meet.google.com/TU-SALA-REUNION'),
  // URL externa por defecto de carpeta o repositorio compartido con clientes (solo texto para plantillas)
  drive_link: getEnvLink('VITE_DEFAULT_DRIVE_LINK', 'https://drive.google.com/drive/folders/TU-CARPETA-CRM'),
};
