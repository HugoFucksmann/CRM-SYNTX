import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
const SUPABASE_URL: string = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
const SUPABASE_ANON_KEY: string = typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';

const isValidHttpUrl = (value: string) => /^https?:\/\/.+/i.test(value);

export const missingSupabaseEnvVars: string[] = [
  ...(!isValidHttpUrl(SUPABASE_URL) ? ['VITE_SUPABASE_URL'] : []),
  ...(!SUPABASE_ANON_KEY ? ['VITE_SUPABASE_ANON_KEY'] : []),
];

export const isSupabaseConfigured = missingSupabaseEnvVars.length === 0;

function createUnconfiguredClientProxy(): SupabaseClient {
  const error = new Error(
    `Supabase no está configurado. Faltan variables de entorno: ${missingSupabaseEnvVars.join(', ')}`
  );
  const resolvedErrorResponse = { data: null, error, count: null, status: 503, statusText: 'Service Unavailable' };
  type ResolvedResponse = typeof resolvedErrorResponse;

  const createQueryBuilderProxy = (): unknown => {
    const queryProxy: unknown = new Proxy(() => queryProxy, {
      get(_target, prop) {
        if (prop === 'then') {
          return (
            onFulfilled?: ((value: ResolvedResponse) => unknown) | null,
            onRejected?: ((reason: unknown) => unknown) | null
          ) => Promise.resolve(resolvedErrorResponse).then(onFulfilled, onRejected);
        }
        if (prop === 'catch') {
          return (onRejected?: ((reason: unknown) => unknown) | null) =>
            Promise.resolve(resolvedErrorResponse).catch(onRejected);
        }
        if (prop === 'finally') {
          return (onFinally?: (() => void) | null) =>
            Promise.resolve(resolvedErrorResponse).finally(onFinally);
        }
        return () => queryProxy;
      },
      apply() {
        return queryProxy;
      },
    });
    return queryProxy;
  };

  const proxy = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'then' || prop === 'catch' || prop === 'finally') {
          return undefined;
        }
        if (prop === 'auth') {
          return {
            getSession: async () => ({ data: { session: null }, error }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
            signInWithPassword: async () => ({ data: { user: null, session: null }, error }),
            signOut: async () => ({ error: null }),
            resetPasswordForEmail: async () => ({ data: null, error }),
            updateUser: async () => ({ data: { user: null }, error }),
          };
        }
        if (prop === 'functions') {
          return {
            invoke: async () => ({ data: null, error }),
          };
        }
        if (prop === 'storage') {
          const storageBucket = {
            upload: async () => ({ data: null, error }),
            download: async () => ({ data: null, error }),
            remove: async () => ({ data: null, error }),
            list: async () => ({ data: null, error }),
            createSignedUrl: async () => ({ data: null, error }),
            getPublicUrl: () => ({ data: { publicUrl: '' } }),
          };
          return {
            from: () => storageBucket,
          };
        }
        if (prop === 'channel') {
          return () => ({
            on: () => ({ subscribe: () => ({ unsubscribe: () => {} }) }),
            subscribe: () => ({ unsubscribe: () => {} }),
          });
        }
        if (prop === 'removeChannel') {
          return () => Promise.resolve('ok');
        }
        if (prop === 'from' || prop === 'rpc' || prop === 'schema') {
          return () => createQueryBuilderProxy();
        }
        return () => createQueryBuilderProxy();
      },
    }
  );
  return proxy as unknown as SupabaseClient;
}

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : createUnconfiguredClientProxy();
