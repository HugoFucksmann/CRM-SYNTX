export function normalizeString(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function parseLocalDate(dateString?: string | null): Date | null {
  if (!dateString) return null;
  const trimmed = dateString.trim();
  if (!trimmed) return null;
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    const date = new Date(year, month, day);
    return isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(trimmed);
  return isNaN(date.getTime()) ? null : date;
}

export function toSafeISOMinute(dateString?: string | null): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 16);
}

export function toDateInputValue(dateString?: string | null): string {
  if (!dateString) return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(dateString.trim());
  if (match) return match[1];
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DEFAULT_DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const DEFAULT_DATETIME_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(dateString: string | null | undefined, options?: Intl.DateTimeFormatOptions): string {
  if (!dateString) return '—';
  try {
    const date = parseLocalDate(dateString);
    if (!date) return '—';
    if (!options) {
      return DEFAULT_DATE_FORMATTER.format(date);
    }
    const defaultOptions: Intl.DateTimeFormatOptions = {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      ...options,
    };
    return new Intl.DateTimeFormat('es-ES', defaultOptions).format(date);
  } catch {
    return '—';
  }
}

export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '—';
    return DEFAULT_DATETIME_FORMATTER.format(date);
  } catch {
    return '—';
  }
}

export function formatTimeAgo(dateString: string | null | undefined): string {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return 'Ahora';
    if (diffMin < 60) return `hace ${diffMin}m`;
    if (diffHour < 24) return `hace ${diffHour}h`;
    if (diffDay < 7) return `hace ${diffDay}d`;
    return formatDate(dateString, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function getAvatarColor(str: string | null | undefined): string {
  if (!str) return 'from-accent-500 to-amber-600';
  const colors = [
    'from-accent-500 to-amber-600',
    'from-blue-500 to-indigo-600',
    'from-emerald-500 to-teal-600',
    'from-purple-500 to-pink-600',
    'from-rose-500 to-red-600',
    'from-cyan-500 to-blue-600',
    'from-violet-500 to-purple-600',
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
}

export function getEmpresaAvatarColor(str: string | null | undefined): string {
  const tones = [
    'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
    'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25',
    'bg-accent/12 text-accent border-accent/25',
  ];
  if (!str) return tones[0];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % tones.length;
  return tones[index];
}

const CURRENCY_FORMATTERS = new Map<string, Intl.NumberFormat>();

export function formatCurrency(amount: number | null | undefined, currency: string = 'USD'): string {
  if (amount === null || amount === undefined) return '$0.00';
  const code = (currency || 'USD').toUpperCase();
  let formatter = CURRENCY_FORMATTERS.get(code);
  if (!formatter) {
    formatter = new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    CURRENCY_FORMATTERS.set(code, formatter);
  }
  return formatter.format(amount);
}

export function formatCurrencyTotals(
  entries: Array<{ amount: number | null | undefined; currency?: string | null }>,
  defaultCurrency: string = 'USD'
): string {
  const totalsByCurrency = new Map<string, number>();

  for (const entry of entries) {
    const val = Number(entry.amount) || 0;
    const curr = (entry.currency || defaultCurrency || 'USD').toUpperCase();
    totalsByCurrency.set(curr, (totalsByCurrency.get(curr) || 0) + val);
  }

  const nonZero = Array.from(totalsByCurrency.entries()).filter(([, sum]) => sum !== 0);
  if (nonZero.length > 0) {
    return nonZero.map(([curr, sum]) => formatCurrency(sum, curr)).join(' · ');
  }

  const fallbackCurr = totalsByCurrency.size === 1 ? Array.from(totalsByCurrency.keys())[0] : defaultCurrency;
  return formatCurrency(0, fallbackCurr);
}

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUUID(value?: string | null): value is string {
  if (!value || typeof value !== 'string') return false;
  return UUID_REGEX.test(value.trim());
}

export function sanitizeUUID(value?: string | null): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Normalizes and cleans meeting titles to eliminate redundant prefixes like:
 * "Reunión Cal.com - Reunión: Reunión de 30 min entre SYNTX SOFTWARE y Carlos"
 * -> "Reunión de 30 min con Carlos"
 */
export function cleanMeetingTitle(rawTitle?: string | null): string {
  if (!rawTitle) return 'Reunión sin título';
  let cleaned = rawTitle.trim();

  // Strip stacked Cal.com prefixes
  cleaned = cleaned.replace(/^(Reuni[oó]n\s+Cal\.com\s*[-–—:]\s*)+/gi, '');
  cleaned = cleaned.replace(/^(Cal\.com\s*[-–—:]\s*)+/gi, '');

  // Strip multiple consecutive "Reunión:" or "Reunión -"
  cleaned = cleaned.replace(/^(Reuni[oó]n\s*[:–—]\s*)+/gi, '');

  // If title starts with multiple "Reunión Reunión..."
  cleaned = cleaned.replace(/^(Reuni[oó]n\s+)+(de\s+)?(Reuni[oó]n\s+)/gi, 'Reunión $2');

  // If format is "Reunión de X min entre EMPRESA y NOMBRE", convert to "Reunión de X min con NOMBRE"
  cleaned = cleaned.replace(/\s+entre\s+.*?\s+y\s+(.+)$/i, ' con $1');

  // Strip dangling prefixes if any remain
  cleaned = cleaned.replace(/^(Reuni[oó]n\s*:\s*)+/gi, '');

  // Clean trailing spaces
  cleaned = cleaned.trim();

  // Ensure it has a meaningful title
  if (!cleaned) return 'Reunión';
  return cleaned;
}

/**
 * Normalizes project and opportunity names to avoid meeting title contamination and redundant prefixes:
 * "Reunión: Reunión de 30 min entre SYNTX SOFTWARE y Hugo" -> "Hugo"
 * "Proyecto Hugo" -> "Hugo"
 */
export function cleanProjectName(rawName?: string | null, contact?: { nombre?: string | null; empresa?: string | null } | null): string {
  if (!rawName) {
    if (contact?.empresa) return contact.empresa.trim();
    if (contact?.nombre) return contact.nombre.trim();
    return 'General';
  }

  const cleaned = rawName.trim();

  // If it starts with meeting prefixes like "Reunión:" or "Reunión de ..." or "Cal.com"
  if (/^reuni[oó]n/i.test(cleaned) || /^cal\.com/i.test(cleaned)) {
    if (contact?.empresa) return contact.empresa.trim();
    if (contact?.nombre) return contact.nombre.trim();

    // Try extracting client name from "entre X y Y"
    const match = cleaned.match(/entre\s+.*?\s+y\s+(.+)$/i);
    if (match && match[1]) {
      return match[1].trim();
    }
    return 'General';
  }

  // If name has a redundant "Proyecto " prefix (e.g., "Proyecto Hugo" -> "Hugo", "Proyecto - Hugo" -> "Hugo", "Proyecto: Hugo" -> "Hugo", "Proyecto de Hugo" -> "Hugo")
  if (/^proyecto\s*([:–—-]|de\s+|para\s+|con\s+|\s+)/i.test(cleaned)) {
    const stripped = cleaned.replace(/^proyecto\s*([:–—-]|de\s+|para\s+|con\s+|\s+)\s*/i, '').trim();
    if (stripped) {
      return stripped;
    }
  }

  return cleaned;
}

export interface SanitizeExternalUrlOptions {
  allowMailto?: boolean;
  allowTel?: boolean;
  allowBlob?: boolean;
  assumeHttpsIfMissingProtocol?: boolean;
}

const EXPLICIT_SCHEME_REGEX = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Valida y normaliza URLs externas usando `new URL()`.
 * Por defecto permite únicamente `http:` y `https:`.
 */
export function sanitizeExternalUrl(
  rawUrl?: string | null,
  options: SanitizeExternalUrlOptions = {}
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  if (hasControlChars(rawUrl)) return null;

  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('//')) return null;

  const candidate =
    !EXPLICIT_SCHEME_REGEX.test(trimmed) && options.assumeHttpsIfMissingProtocol
      ? `https://${trimmed}`
      : trimmed;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol === 'http:' || protocol === 'https:') {
    if (!/^https?:\/\//i.test(candidate)) return null;
    return parsed.hostname ? parsed.href : null;
  }
  if (protocol === 'mailto:' && options.allowMailto) {
    return parsed.pathname.trim() ? parsed.href : null;
  }
  if (protocol === 'tel:' && options.allowTel) {
    return parsed.pathname.trim() ? parsed.href : null;
  }
  if (protocol === 'blob:' && options.allowBlob) {
    return parsed.href;
  }

  return null;
}

/**
 * Abre URLs externas de forma segura sin recurrir a window.open.
 */
export function openExternalUrl(rawUrl?: string | null): boolean {
  const safeHref = sanitizeExternalUrl(rawUrl, {
    allowBlob: true,
    allowMailto: true,
    allowTel: true,
  });
  if (!safeHref) return false;

  if (typeof document !== 'undefined') {
    const anchor = document.createElement('a');
    anchor.href = safeHref;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    return true;
  }

  return false;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, ch => HTML_ESCAPE_MAP[ch] || ch);
}

/**
 * Neutraliza fórmulas CSV (=, +, -, @, \t, \r) y escapa comillas dobles RFC 4180.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '""';
  }
  const str = String(value);
  const needsNeutralization = /^[\t\r]|^\s*[=+\-@\t\r]/.test(str);
  const safeStr = needsNeutralization ? `'${str}` : str;
  return `"${safeStr.replace(/"/g, '""')}"`;
}

export function isTaskOpen(task?: { estado?: string | null } | null): boolean {
  return task?.estado === 'pendiente' || task?.estado === 'en_progreso';
}

export function isTaskClosed(task?: { estado?: string | null } | null): boolean {
  return task?.estado === 'completada' || task?.estado === 'cancelada';
}

export function safeGetStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeGetStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = safeGetStorage(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSetStorage(key: string, value: string): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeSetStorageJson(key: string, value: unknown): boolean {
  try {
    return safeSetStorage(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

export function safeRemoveStorage(key: string): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function isMissingJoinRelationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  return code === 'PGRST200' || code === '42703';
}

export function isMissingColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = String((error as { code?: unknown }).code || '');
  const msg = String((error as { message?: unknown }).message || '');
  return code === '42703' || /column .* does not exist/i.test(msg);
}

export function isRpcMissingError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = String((error as { code?: unknown }).code || '');
  const msg = String((error as { message?: unknown }).message || '');
  return code === '42883' || code === 'PGRST202' || /could not find the function/i.test(msg);
}

/**
 * Sanitiza términos de búsqueda antes de insertarlos en filtros PostgREST `.or(...ilike...)`
 * para prevenir inyección de operadores (comas, paréntesis, comodines).
 */
export function sanitizePostgrestSearchTerm(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .slice(0, 120)
    .replace(/[,()*\\]/g, ' ')
    .replace(/[%_]/g, ch => `\\${ch}`)
    .replace(/\s+/g, ' ')
    .trim();
}
