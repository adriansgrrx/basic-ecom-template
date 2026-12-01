import { storeConfig } from '@tenant/store.config';
import { create } from 'zustand';
import { apiRequest } from '@/lib/api';

export interface AdminSession {
  email: string;
  role: 'admin';
}

const ADMIN_SESSION_HINT_KEY = 'admin_session_hint';

function hasSessionHint(): boolean {
  try {
    return window.localStorage.getItem(ADMIN_SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function setSessionHint(active: boolean): void {
  try {
    if (active) {
      window.localStorage.setItem(ADMIN_SESSION_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(ADMIN_SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

interface AdminSessionState {
  session: AdminSession | null;
  authChecked: boolean;
  checking: boolean;
  checkSession: (options?: { force?: boolean }) => Promise<void>;
  setSession: (session: AdminSession | null) => void;
  logout: () => Promise<void>;
}

export const useAdminSessionStore = create<AdminSessionState>((set, get) => ({
  session: null,
  authChecked: false,
  checking: false,

  checkSession: async (options) => {
    const force = options?.force ?? false;

    if (!storeConfig.features.useDatabaseCMS) {
      set({ session: null, authChecked: true, checking: false });
      return;
    }

    if (!force && !hasSessionHint()) {
      set({ session: null, authChecked: true, checking: false });
      return;
    }

    if (get().checking) return;

    set({ checking: true });
    try {
      const user = await apiRequest<AdminSession>('/admin/me');
      setSessionHint(true);
      set({ session: user, authChecked: true, checking: false });
    } catch {
      setSessionHint(false);
      set({ session: null, authChecked: true, checking: false });
    }
  },

  setSession: (session) => {
    setSessionHint(Boolean(session));
    set({ session, authChecked: true });
  },

  logout: async () => {
    try {
      await apiRequest('/admin/logout', { method: 'POST' });
    } finally {
      setSessionHint(false);
      set({ session: null, authChecked: true });
    }
  },
}));
