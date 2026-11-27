import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  isValidUUID,
  sanitizeUUID,
  parseLocalDate,
  toSafeISOMinute,
  toDateInputValue,
  formatCurrencyTotals,
  cleanMeetingTitle,
  cleanProjectName,
  openExternalUrl,
  escapeHtml,
  sanitizeExternalUrl,
  escapeCsvCell,
  isTaskOpen,
  isTaskClosed,
  safeGetStorage,
  safeGetStorageJson,
  safeSetStorage,
  safeSetStorageJson,
  safeRemoveStorage,
} from '../utils';
import { SafeExternalLink } from '../../components/shared/SafeExternalLink';

describe('utils — UUID validation & sanitization', () => {
  it('validates and preserves canonical v4 UUIDs (trimming whitespace)', () => {
    const valid = '550e8400-e29b-41d4-a716-446655440000';
    expect(isValidUUID(valid)).toBe(true);
    expect(sanitizeUUID(`  ${valid}  `)).toBe(valid);
  });

  it('rejects non-UUID strings such as TEAM_MEMBERS names, emails, or empty values', () => {
    expect(isValidUUID('')).toBe(false);
    expect(isValidUUID(null)).toBe(false);
    expect(isValidUUID(undefined)).toBe(false);
    expect(sanitizeUUID('Carlos')).toBeNull();
    expect(sanitizeUUID('agent@syntx.dev')).toBeNull();
    expect(sanitizeUUID('team-1')).toBeNull();
    expect(sanitizeUUID('12345')).toBeNull();
    // Invalid version/variant nibbles
    expect(sanitizeUUID('550e8400-e29b-91d4-c716-446655440000')).toBeNull();
  });
});

describe('utils — Date & currency helpers', () => {
  it('parses YYYY-MM-DD in local time without shifting day backwards in UTC-', () => {
    const parsed = parseLocalDate('2026-05-15');
    expect(parsed).not.toBeNull();
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(4);
    expect(parsed?.getDate()).toBe(15);
  });

  it('returns null / empty string safely on invalid dates without throwing', () => {
    expect(parseLocalDate('')).toBeNull();
    expect(parseLocalDate('not-a-date')).toBeNull();
    expect(toSafeISOMinute('not-a-date')).toBe('');
    expect(toDateInputValue('invalid-date')).toBe('');
    expect(toDateInputValue('2026-06-01T14:30:00.000Z')).toBe('2026-06-01');
  });

  it('aggregates currency totals separately per currency instead of summing mixed currencies', () => {
    const summary = formatCurrencyTotals([
      { amount: 1000, currency: 'USD' },
      { amount: 500, currency: 'usd' },
      { amount: 250, currency: 'EUR' },
    ]);
    expect(summary).toContain('·');
    expect(summary).toContain('US$');
    expect(summary).toContain('1.500');
    expect(summary).toContain('EUR');
    expect(summary).toContain('250');
  });
});

describe('utils — Meeting/project naming & safe external links', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips stacked Cal.com prefixes from meeting titles and project names', () => {
    expect(
      cleanMeetingTitle('Reunión Cal.com - Reunión: Reunión de 30 min entre SYNTX y Sofía')
    ).toBe('Reunión de 30 min con Sofía');

    expect(
      cleanProjectName('Reunión: Discovery entre SYNTX y Acme', { empresa: 'Acme Corp' })
    ).toBe('Acme Corp');

    expect(cleanProjectName('Proyecto: Rediseño Portal')).toBe('Rediseño Portal');
  });

  it('opens safe URLs via an anchor with target=_blank and rel=noopener noreferrer', () => {
    const clickSpy = vi.fn();
    const realCreate = document.createElement.bind(document);
    let createdAnchor: HTMLAnchorElement | null = null;

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = realCreate(tagName);
      if (tagName.toLowerCase() === 'a') {
        createdAnchor = el as HTMLAnchorElement;
        vi.spyOn(createdAnchor, 'click').mockImplementation(clickSpy);
      }
      return el;
    });

    expect(openExternalUrl('https://meet.google.com/abc-defg-hij')).toBe(true);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(createdAnchor).not.toBeNull();
    expect(createdAnchor!.target).toBe('_blank');
    expect(createdAnchor!.rel).toBe('noopener noreferrer');
    expect(createdAnchor!.href).toBe('https://meet.google.com/abc-defg-hij');
  });

  it('blocks unsafe URL schemes such as javascript: or empty strings', () => {
    expect(openExternalUrl('')).toBe(false);
    expect(openExternalUrl(null)).toBe(false);
    expect(openExternalUrl('javascript:alert(1)')).toBe(false);
    expect(openExternalUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
  });
});

describe('utils — HTML escaping (SEC-01)', () => {
  it('escapes HTML meta-characters so injected tags remain literal text', () => {
    const payload = '<img src=x onerror=alert(1)> & "test" \'single\'';
    expect(escapeHtml(payload)).toBe(
      '&lt;img src=x onerror=alert(1)&gt; &amp; &quot;test&quot; &#39;single&#39;'
    );
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('utils & SafeExternalLink — URL sanitization (SEC-03)', () => {
  it('allows http/https and rejects javascript:, data:, httpfoo:, protocol-relative, and malformed URLs', () => {
    expect(sanitizeExternalUrl('https://ejemplo.com')).toBe('https://ejemplo.com/');
    expect(sanitizeExternalUrl('http://localhost:3000/test')).toBe('http://localhost:3000/test');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('httpfoo:x')).toBeNull();
    expect(sanitizeExternalUrl('https:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('//evil.com')).toBeNull();
    expect(sanitizeExternalUrl('not a valid url')).toBeNull();
    expect(sanitizeExternalUrl('')).toBeNull();
  });

  it('supports optional mailto:, tel:, and assumeHttpsIfMissingProtocol safely', () => {
    expect(sanitizeExternalUrl('mailto:a@b.com')).toBeNull();
    expect(sanitizeExternalUrl('mailto:a@b.com', { allowMailto: true })).toBe('mailto:a@b.com');
    expect(sanitizeExternalUrl('tel:+34123456', { allowTel: true })).toBe('tel:+34123456');
    expect(sanitizeExternalUrl('ejemplo.com', { assumeHttpsIfMissingProtocol: true })).toBe('https://ejemplo.com/');
    expect(sanitizeExternalUrl('javascript:alert(1)', { assumeHttpsIfMissingProtocol: true })).toBeNull();
    expect(sanitizeExternalUrl('httpfoo:x', { assumeHttpsIfMissingProtocol: true })).toBeNull();
  });

  it('SafeExternalLink renders safe anchor with rel=noopener noreferrer and suppresses unsafe links', () => {
    const { rerender } = render(
      React.createElement(SafeExternalLink, { href: 'https://ejemplo.com' }, 'Abrir')
    );
    const link = screen.getByRole('link', { name: 'Abrir' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://ejemplo.com/');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');

    rerender(
      React.createElement(SafeExternalLink, { href: 'javascript:alert(1)' }, 'Malicioso')
    );
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('utils — CSV formula neutralization (SEC-06)', () => {
  it('neutralizes leading =, +, -, @, tab, and CR characters and escapes double quotes', () => {
    expect(escapeCsvCell('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-cmd|a')).toBe('"\'-cmd|a"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell('\t=2+2')).toBe('"\'\t=2+2"');
    expect(escapeCsvCell('\r=2+2')).toBe('"\'\r=2+2"');
    expect(escapeCsvCell('  =2+2')).toBe('"\'  =2+2"');
    expect(escapeCsvCell('Acme "SYNTX"')).toBe('"Acme ""SYNTX"""');
    expect(escapeCsvCell(1250)).toBe('1250');
    expect(escapeCsvCell(null)).toBe('""');
  });
});

describe('utils — Task status predicates (BUG-01)', () => {
  it('distinguishes open tasks (pendiente, en_progreso) from closed tasks (completada, cancelada)', () => {
    expect(isTaskOpen({ estado: 'pendiente' })).toBe(true);
    expect(isTaskOpen({ estado: 'en_progreso' })).toBe(true);
    expect(isTaskOpen({ estado: 'completada' })).toBe(false);
    expect(isTaskOpen({ estado: 'cancelada' })).toBe(false);
    expect(isTaskOpen(null)).toBe(false);

    expect(isTaskClosed({ estado: 'completada' })).toBe(true);
    expect(isTaskClosed({ estado: 'cancelada' })).toBe(true);
    expect(isTaskClosed({ estado: 'pendiente' })).toBe(false);
    expect(isTaskClosed({ estado: 'en_progreso' })).toBe(false);
  });
});

describe('utils — Safe localStorage wrappers (BUG-03)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('handles QuotaExceededError and malformed JSON without throwing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError');
    });

    expect(safeSetStorage('k', 'val')).toBe(false);
    expect(safeSetStorageJson('k', { ok: true })).toBe(false);

    vi.restoreAllMocks();
    localStorage.setItem('broken_json', '{invalid-json');
    expect(safeGetStorageJson('broken_json', { fallback: true })).toEqual({ fallback: true });

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('SecurityError', 'SecurityError');
    });
    expect(safeGetStorage('any')).toBeNull();

    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('SecurityError', 'SecurityError');
    });
    expect(safeRemoveStorage('any')).toBe(false);
  });
});
