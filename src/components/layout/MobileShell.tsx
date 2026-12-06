// src/components/layout/MobileShell.tsx
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Toolbar,
  Typography,
} from '@mui/material';

export type AppRoute = 'ledger' | 'accounts' | 'debts' | 'assets' | 'settings';

interface MobileShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: ReactNode;
}

function MenuIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />
    </svg>
  );
}

export function MobileShell({
  activeRoute,
  onNavigate,
  children,
}: MobileShellProps) {
  const { t } = useTranslation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const routeTitles: Record<AppRoute, string> = {
    ledger: t('app.title'),
    accounts: t('nav.accounts'),
    debts: t('nav.debts'),
    assets: t('nav.assets'),
    settings: t('nav.settings'),
  };

  const handleSelect = (route: AppRoute) => {
    onNavigate(route);
    setDrawerOpen(false);
  };

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        bgcolor: 'background.default',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 430,
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.paper',
          boxShadow: { sm: 3 },
          position: 'relative',
        }}
      >
        <AppBar position="sticky" color="default" sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Toolbar sx={{ minHeight: 56 }}>
            <IconButton
              edge="start"
              color="inherit"
              aria-label="Open menu"
              onClick={() => setDrawerOpen(true)}
              sx={{ mr: 1.5 }}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" component="h1" sx={{ fontWeight: 700, flexGrow: 1 }}>
              {routeTitles[activeRoute]}
            </Typography>
          </Toolbar>
        </AppBar>

        {/* With stylis-plugin-rtl + theme.direction='rtl', anchor="left" automatically opens from the right in RTL */}
        <Drawer
          anchor="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          slotProps={{ paper: { sx: { width: 270 } } }}
        >
          <Box sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {t('app.title')}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {t('app.subtitle')}
            </Typography>
          </Box>
          <Divider />
          <List>
            <ListItemButton selected={activeRoute === 'ledger'} onClick={() => handleSelect('ledger')}>
              <ListItemText primary={t('nav.ledger')} />
            </ListItemButton>
            <ListItemButton selected={activeRoute === 'accounts'} onClick={() => handleSelect('accounts')}>
              <ListItemText primary={t('nav.accounts')} />
            </ListItemButton>
            <ListItemButton selected={activeRoute === 'debts'} onClick={() => handleSelect('debts')}>
              <ListItemText primary={t('nav.debts')} />
            </ListItemButton>
            <ListItemButton selected={activeRoute === 'assets'} onClick={() => handleSelect('assets')}>
              <ListItemText primary={t('nav.assets')} />
            </ListItemButton>
          </List>
          <Divider />
          <List>
            <ListItemButton selected={activeRoute === 'settings'} onClick={() => handleSelect('settings')}>
              <ListItemText primary={t('nav.settings')} />
            </ListItemButton>
          </List>
        </Drawer>

        <Box component="main" sx={{ flex: 1, overflowY: 'auto', p: 2, pb: 9 }}>
          {children}
        </Box>

        <Paper sx={{ position: 'sticky', bottom: 0, borderTop: 1, borderColor: 'divider', zIndex: 10 }}>
          <BottomNavigation
            showLabels
            value={activeRoute === 'settings' ? false : activeRoute}
            onChange={(_, nextRoute: AppRoute) => onNavigate(nextRoute)}
          >
            <BottomNavigationAction label={t('nav.ledger')} value="ledger" />
            <BottomNavigationAction label={t('nav.accounts')} value="accounts" />
            <BottomNavigationAction label={t('nav.debts')} value="debts" />
            <BottomNavigationAction label={t('nav.assets')} value="assets" />
          </BottomNavigation>
        </Paper>
      </Box>
    </Box>
  );
}