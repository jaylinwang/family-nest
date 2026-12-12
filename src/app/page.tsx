import { getCurrentSession, isAuthEnabled } from '@/lib/auth';
import { createDemoPreset } from '@/lib/default-data';
import { getStorageMode, loadWalletData } from '@/lib/storage';
import LoginView from '@/components/LoginView';
import NestApp from '@/components/NestApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === '1';
  const authEnabled = !isDemoMode && isAuthEnabled();
  const session = await getCurrentSession();

  if (authEnabled && !session) {
    return <LoginView />;
  }

  const storageMode = getStorageMode();
  const initialData = isDemoMode ? createDemoPreset('family') : await loadWalletData();

  return (
    <NestApp
      initialData={initialData}
      role={isDemoMode ? 'admin' : session?.role || 'admin'}
      storageMode={storageMode}
      authEnabled={authEnabled}
      isDemoMode={isDemoMode}
    />
  );
}
