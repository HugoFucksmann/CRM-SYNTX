import { describe, it, expect, vi, afterEach } from 'vitest';
import { logger } from '../logger';

describe('Structured client logger (V2-B7)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats scoped info, warn and error logs consistently', () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const infoEntry = logger.info('auth', 'Session refreshed');
    expect(infoEntry.level).toBe('info');
    expect(infoEntry.scope).toBe('auth');
    expect(infoSpy).toHaveBeenCalledWith('[SYNTX:auth] Session refreshed');

    const warnEntry = logger.warn('supabaseStorage', 'Upload fallback', { code: 400 });
    expect(warnEntry.level).toBe('warn');
    expect(warnSpy).toHaveBeenCalledWith('[SYNTX:supabaseStorage] Upload fallback', { code: 400 });

    const err = new Error('Timeout');
    const errorEntry = logger.error('automations', 'Edge invoke failed', err);
    expect(errorEntry.level).toBe('error');
    expect(errorEntry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(errorSpy).toHaveBeenCalledWith('[SYNTX:automations] Edge invoke failed', err);
  });
});
