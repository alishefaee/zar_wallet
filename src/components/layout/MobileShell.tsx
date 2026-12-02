// src/components/layout/MobileShell.tsx
import { useState, type ReactNode } from 'react';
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

const ROUTE_TITLES: Record<AppRoute, string> = {
  ledger: 'Zar Wallet',
  accounts: 'Accounts',
  debts: 'Debts & Loans',
  assets: 'Asset Lots',
  settings: 'Settings & Preferences',
};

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
  const [drawerOpen, setDrawerOpen] = useState(false);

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
      {/* Mobile-ratio container (full width on phones, 430px phone frame on desktop) */}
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
        {/* Top App Bar */}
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
              {ROUTE_TITLES[activeRoute]}
            </Typography>
          </Toolbar>
        </AppBar>

        {/* Sidebar Drawer */}
        <Drawer
          anchor="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          PaperProps={{ sx: { width: 270 } }}
        >
          <Box sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Zar Wallet
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Offline Personal Finance
            </Typography>
          </Box>
          <Divider />
          <List>
            <ListItemButton
              selected={activeRoute === 'ledger'}
              onClick={() => handleSelect('ledger')}
            >
              <ListItemText primary="Ledger" secondary="Expense, Income, Transfer" />
            </ListItemButton>
            <ListItemButton
              selected={activeRoute === 'accounts'}
              onClick={() => handleSelect('accounts')}
            >
              <ListItemText primary="Accounts & Cards" />
            </ListItemButton>
            <ListItemButton
              selected={activeRoute === 'debts'}
              onClick={() => handleSelect('debts')}
            >
              <ListItemText primary="Debts & Loans" />
            </ListItemButton>
            <ListItemButton
              selected={activeRoute === 'assets'}
              onClick={() => handleSelect('assets')}
            >
              <ListItemText primary="Asset Lots" secondary="Gold, Metals, Shares" />
            </ListItemButton>
          </List>
          <Divider />
          <List>
            <ListItemButton
              selected={activeRoute === 'settings'}
              onClick={() => handleSelect('settings')}
            >
              <ListItemText
                primary="Settings & Preferences"
                secondary="Language, Calendar, Currency, Tags"
              />
            </ListItemButton>
          </List>
        </Drawer>

        {/* Scrollable Page Content */}
        <Box component="main" sx={{ flex: 1, overflowY: 'auto', p: 2, pb: 9 }}>
          {children}
        </Box>

        {/* Bottom Navigation */}
        <Paper
          sx={{
            position: 'sticky',
            bottom: 0,
            borderTop: 1,
            borderColor: 'divider',
            zIndex: 10,
          }}
        >
          <BottomNavigation
            showLabels
            value={activeRoute === 'settings' ? false : activeRoute}
            onChange={(_, nextRoute: AppRoute) => onNavigate(nextRoute)}
          >
            <BottomNavigationAction label="Ledger" value="ledger" />
            <BottomNavigationAction label="Accounts" value="accounts" />
            <BottomNavigationAction label="Debts" value="debts" />
            <BottomNavigationAction label="Assets" value="assets" />
          </BottomNavigation>
        </Paper>
      </Box>
    </Box>
  );
}