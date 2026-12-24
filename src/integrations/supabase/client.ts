// Supabase client with automatic server-backed local fallback
// when VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are not configured.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { brokeredPreviewStorage } from './previewAuthStorage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

type AuthListener = (event: string, session: MockSession | null) => void;
type Row = Record<string, unknown>;
type QueryResult = { data: unknown; error: { message: string } | null };

interface MockUser {
  id: string;
  email: string;
  aud: string;
  role: string;
  created_at: string;
}

interface MockSession {
  access_token: string;
  token_type: string;
  user: MockUser;
}

interface MockQueryBuilder extends PromiseLike<QueryResult> {
  select: (columns?: string) => MockQueryBuilder;
  insert: (data: Row) => MockQueryBuilder;
  update: (data: Row) => MockQueryBuilder;
  delete: () => MockQueryBuilder;
  eq: (column: string, value: unknown) => MockQueryBuilder;
  gte: (column: string, value: unknown) => MockQueryBuilder;
  lte: (column: string, value: unknown) => MockQueryBuilder;
  order: (column: string, opts?: { ascending?: boolean }) => MockQueryBuilder;
  single: () => Promise<QueryResult>;
  maybeSingle: () => Promise<QueryResult>;
}

const STORAGE_PREFIX = 'upsc_cakm_local_';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in local fallback mode.
  }
}

function createLocalId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function toSession(user: MockUser | null): MockSession | null {
  if (!user) return null;
  // Cookie-backed server session; no bearer token is persisted in localStorage.
  return {
    access_token: 'cookie-session',
    token_type: 'cookie',
    user,
  };
}

function createMockSupabaseClient(): SupabaseClient<Database> {
  const listeners = new Set<AuthListener>();
  const fileUrls = new Map<string, string>();
  let currentUser: MockUser | null = null;
  let loadedInitialSession = false;

  const notify = (event: string, user: MockUser | null) => {
    currentUser = user;
    loadedInitialSession = true;
    const session = toSession(user);
    listeners.forEach((cb) => {
      try {
        cb(event, session);
      } catch {
        // Ignore listener errors.
      }
    });
  };

  const fetchCurrentUser = async (): Promise<MockUser | null> => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
        headers: { 'X-Requested-With': 'fetch' },
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { user?: MockUser | null };
      currentUser = json.user ?? null;
      loadedInitialSession = true;
      return currentUser;
    } catch {
      return null;
    }
  };

  const tableKey = (table: string) => `${STORAGE_PREFIX}table_${table}`;
  const loadRows = (table: string): Row[] => readJson<Row[]>(tableKey(table), []);
  const saveRows = (table: string, rows: Row[]) => writeJson(tableKey(table), rows);

  type QueryOp = 'select' | 'insert' | 'update' | 'delete';

  const createQueryBuilder = (table: string): MockQueryBuilder => {
    let op: QueryOp = 'select';
    let payload: Row | null = null;
    const filters: Array<(row: Row) => boolean> = [];
    let orderBy: { column: string; ascending: boolean } | null = null;
    let mode: 'many' | 'single' | 'maybeSingle' = 'many';

    const execute = async (): Promise<QueryResult> => {
      const rows = loadRows(table);
      const now = new Date().toISOString();

      if (op === 'insert' && payload) {
        const record: Row = {
          id: createLocalId(),
          ...payload,
          created_at: payload.created_at ?? now,
          updated_at: payload.updated_at ?? now,
        };
        saveRows(table, [record, ...rows]);
        return { data: mode === 'many' ? [record] : record, error: null };
      }

      if (op === 'update' && payload) {
        const updated: Row[] = [];
        const next = rows.map((row) => {
          if (filters.every((fn) => fn(row))) {
            const merged: Row = { ...row, ...payload, updated_at: now };
            updated.push(merged);
            return merged;
          }
          return row;
        });
        saveRows(table, next);
        if (mode === 'single') {
          return updated[0]
            ? { data: updated[0], error: null }
            : { data: null, error: { message: 'Row not found' } };
        }
        if (mode === 'maybeSingle') {
          return { data: updated[0] ?? null, error: null };
        }
        return { data: updated, error: null };
      }

      if (op === 'delete') {
        const removed: Row[] = [];
        const remaining = rows.filter((row) => {
          const match = filters.every((fn) => fn(row));
          if (match) removed.push(row);
          return !match;
        });
        saveRows(table, remaining);
        if (mode === 'single') {
          return removed[0]
            ? { data: removed[0], error: null }
            : { data: null, error: { message: 'Row not found' } };
        }
        if (mode === 'maybeSingle') {
          return { data: removed[0] ?? null, error: null };
        }
        return { data: removed, error: null };
      }

      let result = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderBy) {
        const { column, ascending } = orderBy;
        result = [...result].sort((a, b) => {
          const av = String(a[column] ?? '');
          const bv = String(b[column] ?? '');
          if (av < bv) return ascending ? -1 : 1;
          if (av > bv) return ascending ? 1 : -1;
          return 0;
        });
      }

      if (mode === 'single') {
        return result[0]
          ? { data: result[0], error: null }
          : { data: null, error: { message: 'Row not found' } };
      }
      if (mode === 'maybeSingle') {
        return { data: result[0] ?? null, error: null };
      }
      return { data: result, error: null };
    };

    const builder: MockQueryBuilder = {
      select: () => builder,
      insert: (data: Row) => {
        op = 'insert';
        payload = data;
        return builder;
      },
      update: (data: Row) => {
        op = 'update';
        payload = data;
        return builder;
      },
      delete: () => {
        op = 'delete';
        return builder;
      },
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return builder;
      },
      gte: (column: string, value: unknown) => {
        filters.push((row) => String(row[column] ?? '') >= String(value));
        return builder;
      },
      lte: (column: string, value: unknown) => {
        filters.push((row) => String(row[column] ?? '') <= String(value));
        return builder;
      },
      order: (column: string, opts?: { ascending?: boolean }) => {
        orderBy = { column, ascending: opts?.ascending !== false };
        return builder;
      },
      single: () => {
        mode = 'single';
        return execute();
      },
      maybeSingle: () => {
        mode = 'maybeSingle';
        return execute();
      },
      then: (onFulfilled, onRejected) => execute().then(onFulfilled, onRejected),
    };

    return builder;
  };

  const mock = {
    auth: {
      onAuthStateChange: (callback: AuthListener) => {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                listeners.delete(callback);
              },
            },
          },
        };
      },
      getSession: async () => {
        const user = loadedInitialSession ? currentUser : await fetchCurrentUser();
        return {
          data: { session: toSession(user) },
          error: null,
        };
      },
      getUser: async () => {
        const user = loadedInitialSession ? currentUser : await fetchCurrentUser();
        return {
          data: { user },
          error: null,
        };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'fetch',
            },
            body: JSON.stringify({ email, password }),
          });
          const json = (await res.json()) as { user?: MockUser; error?: string };
          if (!res.ok || !json.user) {
            return {
              data: { user: null, session: null },
              error: { message: json.error || 'Sign in failed.' },
            };
          }
          notify('SIGNED_IN', json.user);
          return { data: { user: json.user, session: toSession(json.user) }, error: null };
        } catch (err) {
          return {
            data: { user: null, session: null },
            error: { message: err instanceof Error ? err.message : 'Network error' },
          };
        }
      },
      signUp: async ({ email, password }: { email: string; password: string }) => {
        try {
          const res = await fetch('/api/auth/signup', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'fetch',
            },
            body: JSON.stringify({ email, password }),
          });
          const json = (await res.json()) as { user?: MockUser; error?: string };
          if (!res.ok || !json.user) {
            return {
              data: { user: null, session: null },
              error: { message: json.error || 'Sign up failed.' },
            };
          }
          notify('SIGNED_IN', json.user);
          return { data: { user: json.user, session: toSession(json.user) }, error: null };
        } catch (err) {
          return {
            data: { user: null, session: null },
            error: { message: err instanceof Error ? err.message : 'Network error' },
          };
        }
      },
      signOut: async () => {
        try {
          await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'fetch' },
          });
        } catch {
          // Ignore network error on logout.
        }
        notify('SIGNED_OUT', null);
        return { error: null };
      },
      setSession: async () => {
        const user = await fetchCurrentUser();
        return { data: { user, session: toSession(user) }, error: null };
      },
      signInWithOAuth: async ({ provider }: { provider: string }) => ({
        data: { provider, url: null },
        error: {
          message: `${provider[0].toUpperCase() + provider.slice(1)} sign-in requires Supabase configuration. Please sign in with email and password.`,
        },
      }),
    },
    from: (table: string) => createQueryBuilder(table),
    storage: {
      from: (_bucket: string) => ({
        upload: async (path: string, file: Blob | File) => {
          try {
            const url = URL.createObjectURL(file);
            fileUrls.set(path, url);
            return { data: { path }, error: null };
          } catch (err) {
            return { data: null, error: { message: String(err) } };
          }
        },
        createSignedUrl: async (path: string) => {
          const url = fileUrls.get(path);
          if (!url) {
            return { data: null, error: { message: 'File not available in local session' } };
          }
          return { data: { signedUrl: url }, error: null };
        },
        remove: async (paths: string[]) => {
          paths.forEach((p) => {
            const existing = fileUrls.get(p);
            if (existing) {
              URL.revokeObjectURL(existing);
              fileUrls.delete(p);
            }
          });
          return { data: paths, error: null };
        },
      }),
    },
  };

  return mock as unknown as SupabaseClient<Database>;
}

export const supabase: SupabaseClient<Database> = isSupabaseConfigured
  ? createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        storage: brokeredPreviewStorage(),
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : createMockSupabaseClient();