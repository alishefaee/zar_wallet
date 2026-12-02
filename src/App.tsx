// src/App.tsx
import { useEffect, useState, type ReactNode } from 'react';
import {
  ThemeProvider,
  CssBaseline,
  Box,
  CircularProgress,
  Typography,
} from '@mui/material';
import { theme } from './theme';
import i18n, { applyDocumentDirection } from './i18n';
import { db, seedDatabase } from './db/database';
import { requestPersistentStorage } from './utils/storage';
import { MobileShell, type AppRoute } from './components/layout/MobileShell';
import { SettingsView } from './components/settings/SettingsView';
import { hasPinCode } from './utils/pinSecurity';
import { PinLockScreen } from './components/security/PinLockScreen';

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [activeRoute, setActiveRoute] = useState<AppRoute>('ledger');
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !hasPinCode());

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      await seedDatabase();
      const savedLang = (await db.settings.get('language'))?.value ?? 'en';
      await i18n.changeLanguage(savedLang);
      applyDocumentDirection(savedLang);
      await requestPersistentStorage();
      if (active) setIsReady(true);
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppProviders>
      {!isReady ? (
        <Box
          sx={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CircularProgress aria-label="Loading Zar Wallet" />
        </Box>
      ) : !isUnlocked ? (
        <PinLockScreen onUnlocked={() => setIsUnlocked(true)} />
      ) : (
        <MobileShell activeRoute={activeRoute} onNavigate={setActiveRoute}>
          {activeRoute === 'settings' ? (
            <SettingsView />
          ) : (
            <Typography sx={{ color: 'text.secondary' }}>
              {activeRoute.toUpperCase()} view — coming next.
            </Typography>
          )}
        </MobileShell>
      )}
    </AppProviders>
  );
}