// src/App.tsx
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from 'stylis-plugin-rtl';
import { useTranslation } from 'react-i18next';
import {
  ThemeProvider,
  CssBaseline,
  Box,
  CircularProgress,
  Typography,
} from '@mui/material';
import { createAppTheme } from './theme';
import { db, seedDatabase } from '@/core/db/database';
import { requestPersistentStorage } from '@/core/utils/storage';
import { MobileShell, type AppRoute } from '@/app/MobileShell';
import { SettingsView } from '@/features/settings/components/SettingsView';
import { hasPinCode } from '@/core/utils/pinSecurity';
import { PinLockScreen } from '@/features/security/components/PinLockScreen';
import i18n, { applyDocumentDirection, getLanguageConfig } from '@/i18n';
import { LedgerView } from '@/features/ledger/components/LedgerView';

const ltrCache = createCache({ key: 'muiltr' });
const rtlCache = createCache({
  key: 'muirtl',
  stylisPlugins: [prefixer, rtlPlugin],
});

export function AppProviders({ children }: { children: ReactNode }) {
  const { i18n: activeI18n } = useTranslation();
  const { dir } = getLanguageConfig(activeI18n.language);

  useEffect(() => {
    applyDocumentDirection(activeI18n.language);
  }, [activeI18n.language]);

  const activeTheme = useMemo(() => createAppTheme(dir), [dir]);

  return (
    <CacheProvider value={dir === 'rtl' ? rtlCache : ltrCache}>
      <ThemeProvider theme={activeTheme} defaultMode="system">
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CacheProvider>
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
          {activeRoute === 'ledger' ? (
            <LedgerView />
          ) : activeRoute === 'settings' ? (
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