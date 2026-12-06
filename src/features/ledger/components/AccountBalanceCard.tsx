// src/components/ledger/AccountBalanceCard.tsx
import { useTranslation } from 'react-i18next';
import { Button, Card, CardContent, Stack, Typography } from '@mui/material';
import type { Account, TransactionDirection } from '@/core/db/types';
import { formatDisplayAmount } from '@/core/utils/money';

interface AccountBalanceCardProps {
  account: Account;
  currency: string;
  numberFormat: string;
  canTransfer: boolean;
  onNewTransaction: (dir: TransactionDirection) => void;
}

export function AccountBalanceCard({
  account,
  currency,
  numberFormat,
  canTransfer,
  onNewTransaction,
}: AccountBalanceCardProps) {
  const { t } = useTranslation();

  return (
    <Card sx={{ borderTop: `4px solid ${account.colorHex}` }}>
      <CardContent>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {t('ledger.currentBalance')}
        </Typography>
        <Typography variant="h5" dir="ltr" sx={{ fontWeight: 700, mb: 2 }}>
          {formatDisplayAmount(account.cachedBalance, currency, numberFormat)}
        </Typography>

        <Stack direction="row" spacing={1}>
          <Button
            variant="contained"
            color="error"
            size="small"
            fullWidth
            onClick={() => onNewTransaction('OUTFLOW')}
          >
            - {t('ledger.expense')}
          </Button>
          <Button
            variant="contained"
            color="success"
            size="small"
            fullWidth
            onClick={() => onNewTransaction('INFLOW')}
          >
            + {t('ledger.income')}
          </Button>
          <Button
            variant="outlined"
            size="small"
            fullWidth
            disabled={!canTransfer}
            onClick={() => onNewTransaction('TRANSFER')}
          >
            {t('ledger.transfer')}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}