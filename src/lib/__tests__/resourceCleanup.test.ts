import { describe, it, expect, vi, afterEach } from 'vitest';
import { soundEffects } from '../audioNotification';
import {
  setStoredDirectoryHandle,
  getStoredDirectoryHandle,
  clearStoredDirectoryHandle,
  type LocalDirectoryHandle,
} from '../localFileSystem';
import { dispatchLocalChange, withSuppressedLocalChange } from '../../services/serviceHelpers';

describe('Resource cleanup & memory leak guards', () => {
  afterEach(() => {
    soundEffects.close();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('soundEffects disconnects Web Audio nodes onended and closes AudioContext cleanly', () => {
    const oscDisconnect = vi.fn();
    const oscConnect = vi.fn();
    const oscStart = vi.fn();
    const oscStop = vi.fn();
    const gainDisconnect = vi.fn();
    const gainConnect = vi.fn();
    const ctxClose = vi.fn().mockResolvedValue(undefined);

    const fakeOsc: {
      type: OscillatorType;
      frequency: { setValueAtTime: ReturnType<typeof vi.fn>; exponentialRampToValueAtTime: ReturnType<typeof vi.fn> };
      connect: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      onended: (() => void) | null;
    } = {
      type: 'sine',
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: oscConnect,
      disconnect: oscDisconnect,
      start: oscStart,
      stop: oscStop,
      onended: null,
    };

    const fakeGain = {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: gainConnect,
      disconnect: gainDisconnect,
    };

    const fakeCtx = {
      state: 'running' as AudioContextState,
      currentTime: 0,
      destination: {},
      resume: vi.fn().mockResolvedValue(undefined),
      close: ctxClose,
      createOscillator: vi.fn(() => fakeOsc),
      createGain: vi.fn(() => fakeGain),
    };

    vi.stubGlobal(
      'AudioContext',
      vi.fn(function AudioContextMock() {
        return fakeCtx;
      })
    );

    soundEffects.playInboundChime();
    expect(oscStart).toHaveBeenCalledTimes(1);
    expect(oscStop).toHaveBeenCalledTimes(1);
    expect(typeof fakeOsc.onended).toBe('function');

    fakeOsc.onended?.();
    expect(oscDisconnect).toHaveBeenCalledTimes(1);
    expect(gainDisconnect).toHaveBeenCalledTimes(1);

    soundEffects.close();
    expect(ctxClose).toHaveBeenCalledTimes(1);
  });

  it('localFileSystem closes IDBDatabase connection after set, get, and clear transactions', async () => {
    const closeSpy = vi.fn();

    const makeOpenMock = (mode: 'complete' | 'error') => {
      return vi.fn(() => {
        const req: {
          result: unknown;
          error: Error | null;
          onsuccess: (() => void) | null;
          onerror: (() => void) | null;
          onupgradeneeded: (() => void) | null;
        } = {
          result: {
            objectStoreNames: { contains: () => true },
            createObjectStore: vi.fn(),
            close: closeSpy,
            transaction: () => {
              const tx: {
                oncomplete: (() => void) | null;
                onerror: (() => void) | null;
                onabort: (() => void) | null;
                error: Error | null;
                objectStore: () => {
                  put: () => void;
                  get: () => { result: unknown; onsuccess: (() => void) | null };
                  delete: () => void;
                };
              } = {
                oncomplete: null,
                onerror: null,
                onabort: null,
                error: mode === 'error' ? new Error('tx failed') : null,
                objectStore: () => ({
                  put: () => {
                    queueMicrotask(() => {
                      if (mode === 'error') tx.onerror?.();
                      else tx.oncomplete?.();
                    });
                  },
                  get: () => {
                    const getReq: { result: unknown; onsuccess: (() => void) | null } = {
                      result: { name: 'CRM_Backup' },
                      onsuccess: null,
                    };
                    queueMicrotask(() => {
                      getReq.onsuccess?.();
                      if (mode === 'error') tx.onerror?.();
                      else tx.oncomplete?.();
                    });
                    return getReq;
                  },
                  delete: () => {
                    queueMicrotask(() => {
                      if (mode === 'error') tx.onerror?.();
                      else tx.oncomplete?.();
                    });
                  },
                }),
              };
              return tx;
            },
          },
          error: null,
          onsuccess: null,
          onerror: null,
          onupgradeneeded: null,
        };
        queueMicrotask(() => req.onsuccess?.());
        return req;
      });
    };

    vi.stubGlobal('indexedDB', { open: makeOpenMock('complete') });
    const fakeHandle = { name: 'CRM_Backup' } as unknown as LocalDirectoryHandle;

    await setStoredDirectoryHandle(fakeHandle);
    const loaded = await getStoredDirectoryHandle();
    await clearStoredDirectoryHandle();

    expect(loaded).toEqual({ name: 'CRM_Backup' });
    expect(closeSpy).toHaveBeenCalledTimes(3);

    closeSpy.mockClear();
    vi.stubGlobal('indexedDB', { open: makeOpenMock('error') });

    await expect(setStoredDirectoryHandle(fakeHandle)).rejects.toThrow('tx failed');
    const failedGet = await getStoredDirectoryHandle();
    expect(failedGet).toBeNull();
    expect(closeSpy).toHaveBeenCalledTimes(2);
  });

  it('withSuppressedLocalChange suppresses crm_store_change inside callback and restores dispatching on error', async () => {
    const events: string[] = [];
    const handler = (e: Event) => {
      events.push((e as CustomEvent<{ table?: string }>).detail?.table || '');
    };
    window.addEventListener('crm_store_change', handler);

    try {
      await withSuppressedLocalChange('tareas', async () => {
        dispatchLocalChange('tareas');
        dispatchLocalChange('negocios');
      });
      expect(events).toEqual(['negocios']);

      await expect(
        withSuppressedLocalChange('tareas', async () => {
          dispatchLocalChange('tareas');
          throw new Error('mutation failed');
        })
      ).rejects.toThrow('mutation failed');

      dispatchLocalChange('tareas');
      expect(events).toEqual(['negocios', 'tareas']);
    } finally {
      window.removeEventListener('crm_store_change', handler);
    }
  });
});
