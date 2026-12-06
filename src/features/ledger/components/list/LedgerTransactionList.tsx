// src/components/ledger/LedgerTransactionList.tsx
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Card,
  Chip,
  Divider,
  List,
  ListItem,
  Pagination,
  Stack,
  Typography,
} from '@mui/material';
import type {
  LedgerFilterType,
  PaginatedLedgerResult,
} from '../../../services/ledgerQueryService';
import { LedgerTransactionRow } from './LedgerTransactionRow';

interface LedgerTransactionListProps {
  ledgerPage: PaginatedLedgerResult | null;
  showAllMode: boolean;
  filterType: LedgerFilterType;
  recentPreviewSize: number;
  currency: string;
  numberFormat: string;
  calendarType: string;
  dateFormat: string;
  onShowAllChange: (showAll: boolean) => void;
  onFilterChange: (filter: LedgerFilterType) => void;
  onPageChange: (page: number) => void;
}

export function LedgerTransactionList({
  ledgerPage,
  showAllMode,
  filterType,
  recentPreviewSize,
  currency,
  numberFormat,
  calendarType,
  dateFormat,
  onShowAllChange,
  onFilterChange,
  onPageChange,
}: LedgerTransactionListProps) {
  const { t } = useTranslation();

  const filterOptions: Array<[LedgerFilterType, string]> = [
    ['ALL', t('ledger.filterAll')],
    ['OUTFLOW', t('ledger.expense')],
    ['INFLOW', t('ledger.income')],
    ['TRANSFER', t('ledger.transfer')],
  ];

  return (
    <>
      <Stack
        direction="row"
        sx={{ justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          {showAllMode
            ? t('ledger.allTransactions')
            : t('ledger.recentTransactions')}
        </Typography>

        {showAllMode ? (
          <Button size="small" onClick={() => onShowAllChange(false)}>
            {t('common.back')}
          </Button>
        ) : (
          (ledgerPage?.totalCount ?? 0) > recentPreviewSize && (
            <Button size="small" onClick={() => onShowAllChange(true)}>
              {t('ledger.seeMore')}
            </Button>
          )
        )}
      </Stack>

      {showAllMode && (
        <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap' }}>
          {filterOptions.map(([val, label]) => (
            <Chip
              key={val}
              size="small"
              label={label}
              color={filterType === val ? 'primary' : 'default'}
              variant={filterType === val ? 'filled' : 'outlined'}
              onClick={() => onFilterChange(val)}
            />
          ))}
        </Stack>
      )}

      <Card>
        <List disablePadding>
          {!ledgerPage || ledgerPage.items.length === 0 ? (
            <ListItem sx={{ py: 3, justifyContent: 'center' }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {t('ledger.noTransactions')}
              </Typography>
            </ListItem>
          ) : (
            ledgerPage.items.map((item, idx) => (
              <Fragment key={item.transaction.id}>
                <LedgerTransactionRow
                  item={item}
                  currency={currency}
                  numberFormat={numberFormat}
                  calendarType={calendarType}
                  dateFormat={dateFormat}
                />
                {idx < ledgerPage.items.length - 1 && (
                  <Divider component="li" />
                )}
              </Fragment>
            ))
          )}
        </List>
      </Card>

      {showAllMode && ledgerPage && ledgerPage.totalPages > 1 && (
        <Stack sx={{ alignItems: 'center' }}>
          <Pagination
            size="small"
            count={ledgerPage.totalPages}
            page={ledgerPage.page}
            onChange={(_, nextPage) => onPageChange(nextPage)}
          />
        </Stack>
      )}
    </>
  );
}