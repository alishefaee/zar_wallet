// src/components/ledger/EmptyAccountsState.tsx
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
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
import { db } from '@/core/db/database';
import { normalizeAmountString, sanitizeAmountInput } from '@/core/utils/money';

interface EmptyAccountsStateProps {
  baseCurrency: string;
  onAccountCreated: (accountId: number) => void;
}

export function EmptyAccountsState({
  baseCurrency,
  onAccountCreated,
}: EmptyAccountsStateProps) {
  const { t } = useTranslation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('Cash');
  const [balance, setBalance] = useState('0');

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;

    const initialAmount = normalizeAmountString(balance);
    const id = await db.accounts.add({
      name: trimmed,
      accountType: 'CASH',
      currencyOrUnit: baseCurrency,
      initialBalance: initialAmount,
      cachedBalance: initialAmount,
      colorHex: '#2563EB',
      isArchived: 0,
      createdAt: Date.now(),
    });

    onAccountCreated(id);
    setDialogOpen(false);
    setName('');
    setBalance('0');
  }

  return (
    <>
      <Card>
        <CardContent>
          <Stack
            spacing={2}
            sx={{ alignItems: 'center', textAlign: 'center', py: 2 }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {t('ledger.noAccountsTitle')}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {t('ledger.noAccountsSubtitle')}
            </Typography>
            <Button variant="contained" onClick={() => setDialogOpen(true)}>
              {t('ledger.addFirstAccount')}
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{t('ledger.addFirstAccount')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              size="small"
              label={t('ledger.accountName')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              fullWidth
            />
            <TextField
              size="small"
              label={t('ledger.initialBalance')}
              value={balance}
              onChange={(e) => setBalance(sanitizeAmountInput(e.target.value))}
              onPaste={(e) => {
                e.preventDefault();
                setBalance(
                  sanitizeAmountInput(e.clipboardData.getData('text'))
                );
              }}
              slotProps={{ htmlInput: { inputMode: 'decimal', dir: 'ltr' } }}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="contained" onClick={handleCreate}>
            {t('common.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}