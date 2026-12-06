// src/components/ledger/LedgerView.tsx
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Stack, Tab, Tabs } from '@mui/material';
import { db } from '../../core/db/database';
import type { TransactionDirection } from '../../core/db/types';
import {
  getAccountLedgerPage,
  type LedgerFilterType,
  type PaginatedLedgerResult,
} from '@/core/services/ledgerQueryService';
import { AccountBalanceCard } from '@/features/ledger/components/AccountBalanceCard';
import { CreateTransactionDialog } from '@/features/ledger/components/transaction-form/CreateTransactionDialog';
import { EmptyAccountsState } from '@/features/ledger/components/EmptyAccountsState';
import { LedgerTransactionList } from '@/features/ledger/components/list/LedgerTransactionList';

const RECENT_PREVIEW_SIZE = 6;
const FULL_PAGE_SIZE = 20;

export function LedgerView() {
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(
    null
  );
  const [showAllMode, setShowAllMode] = useState(false);
  const [filterType, setFilterType] = useState<LedgerFilterType>('ALL');
  const [page, setPage] = useState(1);

  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [txInitialDirection, setTxInitialDirection] =
    useState<TransactionDirection>('OUTFLOW');

  const accounts =
    useLiveQuery(
      () =>
        db.accounts
          .where('isArchived')
          .equals(0)
          .filter((a) => a.accountType !== 'NON_MONETARY')
          .toArray(),
      []
    ) ?? [];

  const settingsRows = useLiveQuery(() => db.settings.toArray(), []) ?? [];
  const settings = Object.fromEntries(
    settingsRows.map((row) => [row.key, row.value])
  ) as Record<string, string>;

  const baseCurrency = settings.base_currency ?? 'USD';
  const numberFormat = settings.number_format ?? '1,234.56';
  const calendarType = settings.calendar_type ?? 'gregorian';
  const dateFormat = settings.date_format ?? 'YYYY-MM-DD';

  useEffect(() => {
    if (accounts.length === 0) {
      setSelectedAccountId(null);
    } else if (
      selectedAccountId === null ||
      !accounts.some((a) => a.id === selectedAccountId)
    ) {
      setSelectedAccountId(accounts[0].id!);
    }
  }, [accounts, selectedAccountId]);

  const activeAccount =
    accounts.find((a) => a.id === selectedAccountId) ?? null;

  const ledgerPage = useLiveQuery(
    async (): Promise<PaginatedLedgerResult | null> => {
      if (!activeAccount?.id) return null;
      return getAccountLedgerPage({
        accountId: activeAccount.id,
        filterType: showAllMode ? filterType : 'ALL',
        page: showAllMode ? page : 1,
        pageSize: showAllMode ? FULL_PAGE_SIZE : RECENT_PREVIEW_SIZE,
      });
    },
    [activeAccount?.id, showAllMode, filterType, page],
    null
  );

  function openNewTx(dir: TransactionDirection) {
    setTxInitialDirection(dir);
    setTxDialogOpen(true);
  }

  function handleShowAllChange(nextShowAll: boolean) {
    setShowAllMode(nextShowAll);
    if (!nextShowAll) setFilterType('ALL');
    setPage(1);
  }

  function handleFilterChange(nextFilter: LedgerFilterType) {
    setFilterType(nextFilter);
    setPage(1);
  }

  if (accounts.length === 0) {
    return (
      <EmptyAccountsState
        baseCurrency={baseCurrency}
        onAccountCreated={setSelectedAccountId}
      />
    );
  }

  const currency = activeAccount?.currencyOrUnit ?? baseCurrency;

  return (
    <Stack spacing={2}>
      <Tabs
        value={activeAccount?.id ?? false}
        onChange={(_, nextId: number) => {
          setSelectedAccountId(nextId);
          setPage(1);
        }}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        {accounts.map((acc) => (
          <Tab key={acc.id} label={acc.name} value={acc.id} />
        ))}
      </Tabs>

      {activeAccount && (
        <AccountBalanceCard
          account={activeAccount}
          currency={currency}
          numberFormat={numberFormat}
          canTransfer={accounts.length >= 2}
          onNewTransaction={openNewTx}
        />
      )}

      <LedgerTransactionList
        ledgerPage={ledgerPage}
        showAllMode={showAllMode}
        filterType={filterType}
        recentPreviewSize={RECENT_PREVIEW_SIZE}
        currency={currency}
        numberFormat={numberFormat}
        calendarType={calendarType}
        dateFormat={dateFormat}
        onShowAllChange={handleShowAllChange}
        onFilterChange={handleFilterChange}
        onPageChange={setPage}
      />

      {activeAccount?.id && (
        <CreateTransactionDialog
          open={txDialogOpen}
          defaultAccountId={activeAccount.id}
          initialDirection={txInitialDirection}
          accounts={accounts}
          onClose={() => setTxDialogOpen(false)}
        />
      )}
    </Stack>
  );
}