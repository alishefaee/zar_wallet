// src/components/DemoDashboard.tsx
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Grid,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { db } from '../db/database';
import { createTransaction, deleteTransaction } from '../services/transactionService';
import { buyAssetLot, sellAssetLot } from '../services/assetLotService';
import { createDebtContract, addDebtRecord } from '../services/debtService';

// Always formats with English digits (0-9)
function formatMoney(minorUnits: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(minorUnits / 100);
}

export function DemoDashboard() {
  const [tab, setTab] = useState(0);
  const [txAmount, setTxAmount] = useState('45');
  const [txDesc, setTxDesc] = useState('Groceries');
  const [debtPayAmount, setDebtPayAmount] = useState('250');

  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? [];
  const transactions =
    useLiveQuery(
      () => db.transactions.orderBy('transactionDate').reverse().limit(15).toArray(),
      []
    ) ?? [];
  const assetLots = useLiveQuery(() => db.assetLots.toArray(), []) ?? [];
  const debts = useLiveQuery(() => db.debtContracts.toArray(), []) ?? [];
  const contacts = useLiveQuery(() => db.contacts.toArray(), []) ?? [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? [];

  const fiatAccounts = accounts.filter((a) => a.accountType !== 'NON_MONETARY');
  const assetAccounts = accounts.filter((a) => a.accountType === 'NON_MONETARY');
  const defaultFiat = fiatAccounts[0];
  const defaultAsset = assetAccounts[0];

  async function handleSeedDemo() {
    if (accounts.length > 0) return;

    const bankId = await db.accounts.add({
      name: 'Main Bank',
      accountType: 'BANK_CHECKING',
      currencyOrUnit: 'USD',
      initialBalance: 1000000,
      cachedBalance: 1000000,
      colorHex: '#2563EB',
      cardLastFour: '4821',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const goldId = await db.accounts.add({
      name: 'Gold Coin',
      accountType: 'NON_MONETARY',
      currencyOrUnit: 'coin',
      initialBalance: 0,
      cachedBalance: 0,
      colorHex: '#EAB308',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const mumId = await db.contacts.add({ name: 'Mum', contactType: 'PERSON' });

    await buyAssetLot({
      assetAccountId: goldId,
      quantity: 2,
      unitBuyPrice: 210000,
      paymentAccountId: bankId,
      dealerOrNote: 'Initial 2 coins',
    });

    await createDebtContract({
      contactId: mumId,
      title: 'Personal Loan to Mum',
      contractType: 'LENT',
      principalAmount: 150000,
      disburseAccountId: bankId,
    });
  }

  async function handleQuickExpense() {
    if (!defaultFiat?.id) return;
    const minor = Math.round(Number(txAmount) * 100);
    if (!Number.isFinite(minor) || minor <= 0) return;

    const foodCat = categories.find((c) => c.name === 'Food');
    await createTransaction({
      transaction: {
        accountId: defaultFiat.id,
        direction: 'OUTFLOW',
        transactionDate: Date.now(),
        tagIds: [],
        description: txDesc || 'Expense',
      },
      splits: [{ amount: minor, categoryId: foodCat?.id }],
    });
    setTxDesc('');
  }

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Stack
        direction="row"
        sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}
      >
        <Box>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
            Zar Wallet
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Offline-first Dexie.js + Atomic Services Preview
          </Typography>
        </Box>
        {accounts.length === 0 && (
          <Button variant="contained" onClick={handleSeedDemo}>
            Load Demo Data
          </Button>
        )}
      </Stack>

      {/* Live Account Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {accounts.map((acc) => (
          <Grid size={{ xs: 12, sm: 6 }} key={acc.id}>
            <Card sx={{ borderTop: `4px solid ${acc.colorHex}` }}>
              <CardContent>
                <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                  <Typography sx={{ fontWeight: 600 }}>{acc.name}</Typography>
                  {acc.cardLastFour && (
                    <Typography
                      variant="caption"
                      dir="ltr"
                      sx={{ color: 'text.secondary' }}
                    >
                      •••• {acc.cardLastFour}
                    </Typography>
                  )}
                </Stack>
                <Typography variant="h6" dir="ltr" sx={{ mt: 1 }}>
                  {acc.accountType === 'NON_MONETARY'
                    ? `${acc.cachedBalance} ${acc.currencyOrUnit}`
                    : formatMoney(acc.cachedBalance)}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Ledger" />
        <Tab label="Asset Lots" />
        <Tab label="Debts" />
      </Tabs>

      {/* Tab 0: Ledger */}
      {tab === 0 && (
        <Stack spacing={2}>
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              label="Amount ($)"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value.replace(/[^0-9.]/g, ''))}
              sx={{ width: 130 }}
            />
            <TextField
              size="small"
              label="Description"
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              fullWidth
            />
            <Button
              variant="contained"
              disabled={!defaultFiat}
              onClick={handleQuickExpense}
            >
              Add Expense
            </Button>
          </Stack>

          {transactions.map((tx) => (
            <Card key={tx.id} variant="outlined">
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 500 }}>
                      {tx.description || tx.direction}
                    </Typography>
                    <Typography
                      variant="caption"
                      dir="ltr"
                      sx={{ color: 'text.secondary' }}
                    >
                      {new Date(tx.transactionDate).toLocaleDateString('en-CA')}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Chip
                      size="small"
                      color={tx.direction === 'INFLOW' ? 'success' : 'error'}
                      label={`${tx.direction === 'INFLOW' ? '+' : '-'}${formatMoney(tx.totalAmount)}`}
                    />
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => deleteTransaction(tx.id!)}
                    >
                      Undo
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {/* Tab 1: Asset Lots */}
      {tab === 1 && (
        <Stack spacing={2}>
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              disabled={!defaultAsset || !defaultFiat}
              onClick={() =>
                buyAssetLot({
                  assetAccountId: defaultAsset!.id!,
                  quantity: 1,
                  unitBuyPrice: 230000,
                  paymentAccountId: defaultFiat!.id!,
                  dealerOrNote: 'Bought 1 coin @ $2,300',
                })
              }
            >
              + Buy 1 Coin ($2,300)
            </Button>
            <Button
              variant="outlined"
              disabled={!defaultAsset || !defaultFiat || defaultAsset.cachedBalance < 1}
              onClick={() =>
                sellAssetLot({
                  assetAccountId: defaultAsset!.id!,
                  quantityToSell: 1,
                  unitSellPrice: 260000,
                  proceedsAccountId: defaultFiat!.id!,
                })
              }
            >
              Sell 1 Coin FIFO ($2,600)
            </Button>
          </Stack>

          {assetLots.map((lot) => (
            <Card key={lot.id} variant="outlined">
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                  <Typography>
                    Lot #{lot.id} — Remaining: <strong>{lot.quantityRemaining}</strong> /{' '}
                    {lot.quantityBought}
                  </Typography>
                  <Typography dir="ltr" sx={{ fontWeight: 600 }}>
                    {formatMoney(lot.unitBuyPrice)} / unit
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {/* Tab 2: Debts */}
      {tab === 2 && (
        <Stack spacing={2}>
          <TextField
            size="small"
            label="Record Amount ($)"
            value={debtPayAmount}
            onChange={(e) => setDebtPayAmount(e.target.value.replace(/[^0-9.]/g, ''))}
            sx={{ width: 180 }}
          />
          {debts.map((debt) => {
            const contact = contacts.find((c) => c.id === debt.contactId);
            return (
              <Card key={debt.id} variant="outlined">
                <CardContent>
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Box>
                      <Typography sx={{ fontWeight: 600 }}>
                        {debt.title} ({contact?.name ?? 'Contact'})
                      </Typography>
                      <Typography
                        variant="body2"
                        dir="ltr"
                        sx={{ color: 'text.secondary' }}
                      >
                        Remaining: {formatMoney(debt.remainingAmount)} /{' '}
                        {formatMoney(debt.principalAmount)}
                      </Typography>
                    </Box>
                    <Chip
                      label={debt.status}
                      color={debt.status === 'CLEARED' ? 'success' : 'warning'}
                      size="small"
                    />
                  </Stack>
                  <Divider sx={{ my: 1.5 }} />
                  <Stack direction="row" spacing={1}>
                    <Button
                      size="small"
                      variant="contained"
                      disabled={!defaultFiat || debt.remainingAmount === 0}
                      onClick={() =>
                        addDebtRecord({
                          debtContractId: debt.id!,
                          action: 'REPAYMENT',
                          accountId: defaultFiat!.id!,
                          principalAmount: Math.round(Number(debtPayAmount) * 100),
                        })
                      }
                    >
                      + Record Repayment
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={!defaultFiat}
                      onClick={() =>
                        addDebtRecord({
                          debtContractId: debt.id!,
                          action: 'ADD_PRINCIPAL',
                          accountId: defaultFiat!.id!,
                          principalAmount: Math.round(Number(debtPayAmount) * 100),
                        })
                      }
                    >
                      + Add Principal
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}
    </Container>
  );
}