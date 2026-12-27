import { WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Shown while the account server cannot be reached (no network, or the database
// is paused or over a limit). Without it a student would see the tutor and
// uploads fail for no stated reason.
export default function AccountOfflineNotice() {
  const { accountOffline } = useAuth();
  if (!accountOffline) return null;
  return (
    <p role="status" className="relative z-10 flex items-start justify-center gap-2 border-b border-coffee-200 bg-coffee-50 px-4 py-2 text-sm text-coffee-700">
      <WifiOff size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      We can&apos;t reach your account right now. Notes and practice still work, and progress is kept on this device until it is back.
    </p>
  );
}
