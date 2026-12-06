// src/components/settings/PinSetupOutlet.tsx
import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  clearPinCode,
  hasPinCode,
  sanitizePinInput,
  setPinCode,
  verifyPinCode,
} from '@/core/utils/pinSecurity';

type PinMode = 'idle' | 'setup' | 'change' | 'disable';

export function PinSetupOutlet() {
  const [enabled, setEnabled] = useState<boolean>(() => hasPinCode());
  const [mode, setMode] = useState<PinMode>('idle');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [ackWipeRisk, setAckWipeRisk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function resetForm(nextMode: PinMode = 'idle') {
    setMode(nextMode);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setAckWipeRisk(false);
    setError(null);
  }

  async function handleEnableOrChange() {
    setError(null);
    setSuccess(null);

    if (mode === 'change') {
      const ok = await verifyPinCode(currentPin);
      if (!ok) {
        setError('Current PIN is incorrect.');
        return;
      }
    }

    if (newPin.length < 4) {
      setError('PIN must be at least 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }
    if (mode === 'setup' && !ackWipeRisk) {
      setError('Please acknowledge the forgotten-PIN warning.');
      return;
    }

    setBusy(true);
    try {
      await setPinCode(newPin);
      setEnabled(true);
      setSuccess(mode === 'setup' ? 'PIN lock enabled.' : 'PIN updated.');
      resetForm('idle');
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setError(null);
    setSuccess(null);

    setBusy(true);
    try {
      const ok = await verifyPinCode(currentPin);
      if (!ok) {
        setError('Current PIN is incorrect.');
        return;
      }
      clearPinCode();
      setEnabled(false);
      setSuccess('PIN lock disabled.');
      resetForm('idle');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <Stack
          direction="row"
          sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            PIN Code Lock
          </Typography>
          <Chip
            label={enabled ? 'Enabled' : 'Disabled'}
            color={enabled ? 'success' : 'default'}
            size="small"
            variant={enabled ? 'filled' : 'outlined'}
          />
        </Stack>

        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Lock Zar Wallet with a 4–8 digit English numeric PIN (0–9).
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}

        {mode === 'idle' && !enabled && (
          <Button
            variant="contained"
            fullWidth
            onClick={() => {
              setSuccess(null);
              resetForm('setup');
            }}
          >
            Set Up PIN Code
          </Button>
        )}

        {mode === 'idle' && enabled && (
          <Stack spacing={1.5}>
            <Button
              variant="contained"
              fullWidth
              onClick={() => {
                setSuccess(null);
                resetForm('change');
              }}
            >
              Change PIN Code
            </Button>
            <Button
              variant="outlined"
              color="error"
              fullWidth
              onClick={() => {
                setSuccess(null);
                resetForm('disable');
              }}
            >
              Disable PIN Lock
            </Button>
          </Stack>
        )}

        {(mode === 'setup' || mode === 'change') && (
          <Stack spacing={2}>
            {mode === 'change' && (
              <TextField
                size="small"
                label="Current PIN"
                type="password"
                value={currentPin}
                onChange={(e) => setCurrentPin(sanitizePinInput(e.target.value))}
                slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr' } }}
                fullWidth
              />
            )}

            <TextField
              size="small"
              label="New PIN (4–8 digits)"
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(sanitizePinInput(e.target.value))}
              slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr' } }}
              fullWidth
            />

            <TextField
              size="small"
              label="Confirm PIN"
              type="password"
              value={confirmPin}
              onChange={(e) => setConfirmPin(sanitizePinInput(e.target.value))}
              slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr' } }}
              fullWidth
            />

            {mode === 'setup' && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={ackWipeRisk}
                    onChange={(e) => setAckWipeRisk(e.target.checked)}
                  />
                }
                label={
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    I understand that forgetting my PIN requires wiping local data (and restoring
                    from Google Drive if backed up).
                  </Typography>
                }
              />
            )}

            <Stack direction="row" spacing={1}>
              <Button variant="outlined" fullWidth onClick={() => resetForm('idle')}>
                Cancel
              </Button>
              <Button
                variant="contained"
                fullWidth
                disabled={busy}
                onClick={handleEnableOrChange}
              >
                Save PIN
              </Button>
            </Stack>
          </Stack>
        )}

        {mode === 'disable' && (
          <Stack spacing={2}>
            <TextField
              size="small"
              label="Enter Current PIN"
              type="password"
              value={currentPin}
              onChange={(e) => setCurrentPin(sanitizePinInput(e.target.value))}
              slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr' } }}
              fullWidth
            />
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" fullWidth onClick={() => resetForm('idle')}>
                Cancel
              </Button>
              <Button
                variant="contained"
                color="error"
                fullWidth
                disabled={busy}
                onClick={handleDisable}
              >
                Disable Lock
              </Button>
            </Stack>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}