// src/App.tsx
import { useEffect, useState, type ReactNode } from 'react';
import { ThemeProvider, CssBaseline, Box, CircularProgress, Typography } from '@mui/material';
import { theme } from './theme';
import { seedInitialData } from './db/database';
import { requestPersistentStorage } from './utils/storage';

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

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      await seedInitialData();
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
      ) : (
        <Box component="main" sx={{ p: 3 }}>
          <Typography variant="h1" sx={{ fontSize: '1.75rem' }}>
            Zar Wallet
          </Typography>
        </Box>
      )}
    </AppProviders>
  );
}