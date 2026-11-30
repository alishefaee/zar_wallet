// src/theme.ts
import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  cssVariables: {
    colorSchemeSelector: 'class',
  },
  colorSchemes: {
    light: {
      palette: {
        primary: {
          main: '#0F172A', // Deep Slate
          light: '#334155',
          dark: '#020617',
        },
        secondary: {
          main: '#D97706', // Warm Gold (Zar)
          light: '#F59E0B',
          dark: '#B45309',
        },
        background: {
          default: '#F8FAFC',
          paper: '#FFFFFF',
        },
        text: {
          primary: '#0F172A',
          secondary: '#64748B',
        },
        success: { main: '#10B981' }, // Income / Settled
        error: { main: '#EF4444' },   // Expense / Overdue
        divider: '#E2E8F0',
      },
    },
    dark: {
      palette: {
        primary: {
          main: '#F8FAFC',
          light: '#FFFFFF',
          dark: '#CBD5E1',
        },
        secondary: {
          main: '#F59E0B',
          light: '#FBBF24',
          dark: '#D97706',
        },
        background: {
          default: '#09090B',
          paper: '#18181B',
        },
        text: {
          primary: '#F8FAFC',
          secondary: '#A1A1AA',
        },
        success: { main: '#34D399' },
        error: { main: '#F87171' },
        divider: '#27272A',
      },
    },
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontWeight: 700, letterSpacing: '-0.025em' },
    h2: { fontWeight: 700, letterSpacing: '-0.02em' },
    h3: { fontWeight: 600, letterSpacing: '-0.015em' },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: ({ theme }) => ({
          border: `1px solid ${theme.palette.divider}`,
        }),
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, paddingInline: 16 },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
    },
  },
});