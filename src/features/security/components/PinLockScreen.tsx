// src/components/security/PinLockScreen.tsx
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { wipeLocalDatabase } from '@/core/db/database';
import { localPrefs } from '@/core/utils/storage';
import {
  clearPinCode,
  sanitizePinInput,
  verifyPinCode,
} from '@/core/utils/pinSecurity';

interface PinLockScreenProps {
  onUnlocked: () => void;
}

export function PinLockScreen({ onUnlocked }: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wipeOpen, setWipeOpen] = useState(false);

  async function handleUnlock() {
    setError(null);
    setBusy(true);
    try {
      const ok = await verifyPinCode(pin);
      if (ok) {
        onUnlocked();
      } else {
        setError('Incorrect PIN. Please try again.');
        setPin('');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleWipeAndReset() {
    setBusy(true);
    try {
      await wipeLocalDatabase();
      clearPinCode();
      localPrefs.clearAll();
      setWipeOpen(false);
      onUnlocked();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        bgcolor: 'background.default',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        p: 2,
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 380 }}>
        <CardContent>
          <Stack spacing={2}>
            <Box>
              <Typography variant="h6" component="h1" sx={{ fontWeight: 700 }}>
                Zar Wallet Locked
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Enter your PIN code to unlock.
              </Typography>
            </Box>

            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              size="small"
              label="PIN Code"
              type="password"
              value={pin}
              onChange={(e) => setPin(sanitizePinInput(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && pin.length >= 4) void handleUnlock();
              }}
              slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr' } }}
              autoFocus
              fullWidth
            />

            <Button
              variant="contained"
              fullWidth
              disabled={busy || pin.length < 4}
              onClick={handleUnlock}
            >
              Unlock
            </Button>

            <Button
              size="small"
              color="error"
              onClick={() => setWipeOpen(true)}
            >
              Forgot PIN? Wipe &amp; Reset App
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Dialog open={wipeOpen} onClose={() => setWipeOpen(false)}>
        <DialogTitle>Wipe Local Data?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            This permanently deletes all local accounts, transactions, debts, and asset lots on
            this device. If you have a Google Drive backup, you can restore it after resetting.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setWipeOpen(false)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={handleWipeAndReset}
          >
            Wipe &amp; Reset
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}