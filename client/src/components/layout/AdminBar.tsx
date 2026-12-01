import { storeConfig } from '@tenant/store.config';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAdminSessionStore } from '@/store/useAdminSessionStore';

export function AdminBar() {
  const location = useLocation();
  const session = useAdminSessionStore((s) => s.session);
  const logout = useAdminSessionStore((s) => s.logout);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);

  if (
    !storeConfig.features.useDatabaseCMS ||
    !session ||
    location.pathname.startsWith('/admin')
  ) {
    return null;
  }

  const handleSignOut = async (): Promise<boolean> => {
    setSigningOut(true);
    try {
      await logout();
      toast.success('Signed out');
      return true;
    } catch {
      toast.error('Failed to sign out');
      return false;
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Admin navigation bar"
      className="w-full bg-zinc-950 text-zinc-100 border-b border-white/10 text-xs"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 min-h-[38px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium tracking-wide whitespace-nowrap">Admin Mode</span>
          <span className="hidden sm:inline text-zinc-400 truncate">({session.email})</span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 font-medium text-white hover:text-zinc-300 transition-colors py-1.5"
          >
            <span>Open Dashboard</span>
          </Link>
          <button
            type="button"
            onClick={() => setSignOutConfirmOpen(true)}
            disabled={signingOut}
            className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors py-1.5 disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={signOutConfirmOpen}
        onOpenChange={setSignOutConfirmOpen}
        title="Sign out of Admin?"
        description={`You will end your current admin session (${session.email}) and need to sign in again to access the dashboard.`}
        confirmLabel="Sign Out"
        pendingLabel="Signing out..."
        loading={signingOut}
        onConfirm={handleSignOut}
      />
    </div>
  );
}
