// src/components/ledger/list/LedgerTransactionRow.tsx
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Box,
    Chip,
    Collapse,
    ListItem,
    Stack,
    Typography,
} from '@mui/material';
import type { LedgerListItem } from '@/core/services/ledgerQueryService';
import {
    absAmount,
    cmpAmounts,
    formatDisplayAmount,
    formatDisplayDate,
    isPositiveAmount,
} from '@/core/utils/money';

interface LedgerTransactionRowProps {
    item: LedgerListItem;
    currency: string;
    numberFormat: string;
    calendarType: string;
    dateFormat: string;
}

export function LedgerTransactionRow({
    item,
    currency,
    numberFormat,
    calendarType,
    dateFormat,
}: LedgerTransactionRowProps) {
    const { t } = useTranslation();
    const [expanded, setExpanded] = useState(false);

    const isSplit = item.splits.length > 1;
    const isPositive = isPositiveAmount(item.signedDelta);
    const isZero = cmpAmounts(item.signedDelta, '0') === 0;
    const signPrefix = isPositive ? '+' : isZero ? '' : '-';
    const amountColor =
        item.transaction.direction === 'TRANSFER'
            ? 'text.primary'
            : isPositive
              ? 'success.main'
              : 'error.main';

    return (
        <ListItem
            onClick={isSplit ? () => setExpanded((prev) => !prev) : undefined}
            sx={{
                py: 1.25,
                px: 2,
                display: 'block',
                cursor: isSplit ? 'pointer' : 'default',
            }}
        >
            <Stack
                direction="row"
                sx={{
                    width: '100%',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1.5,
                }}
            >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                            {item.transaction.direction === 'TRANSFER'
                                ? `${t('ledger.transfer')}: ${item.counterpartyAccountName ?? ''}`
                                : item.primaryCategoryLabel || t('ledger.uncategorized')}
                        </Typography>
                        {isSplit && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={expanded ? '−' : `+${item.splits.length}`}
                                sx={{ height: 18, fontSize: '0.7rem' }}
                            />
                        )}
                    </Stack>

                    {item.transaction.description && (
                        <Typography
                            variant="caption"
                            noWrap
                            sx={{ color: 'text.secondary', display: 'block' }}
                        >
                            {item.transaction.description}
                        </Typography>
                    )}

                    <Typography
                        variant="caption"
                        dir="ltr"
                        sx={{ color: 'text.secondary', display: 'block' }}
                    >
                        {formatDisplayDate(
                            item.transaction.transactionDate,
                            calendarType,
                            dateFormat
                        )}
                    </Typography>
                </Box>

                <Box sx={{ textAlign: 'end', flexShrink: 0 }}>
                    <Typography
                        variant="body2"
                        dir="ltr"
                        sx={{ fontWeight: 700, color: amountColor }}
                    >
                        {signPrefix}
                        {formatDisplayAmount(
                            absAmount(item.signedDelta),
                            currency,
                            numberFormat
                        )}
                    </Typography>
                    <Typography
                        variant="caption"
                        dir="ltr"
                        sx={{ color: 'text.secondary', display: 'block' }}
                    >
                        {t('ledger.balanceShort')}:{' '}
                        {formatDisplayAmount(item.balanceAfter, currency, numberFormat)}
                    </Typography>
                </Box>
            </Stack>

            {isSplit && (
                <Collapse in={expanded} unmountOnExit>
                    <Stack
                        spacing={0.5}
                        sx={{
                            mt: 1,
                            pt: 1,
                            pl: 1.5,
                            borderTop: 1,
                            borderColor: 'divider',
                        }}
                    >
                        {item.splits.map((split, idx) => (
                            <Stack
                                key={split.id ?? idx}
                                direction="row"
                                sx={{ justifyContent: 'space-between', gap: 1 }}
                            >
                                <Typography
                                    variant="caption"
                                    noWrap
                                    sx={{ color: 'text.secondary' }}
                                >
                                    {split.description ||
                                        (split.debtRole
                                            ? split.debtRole === 'PRINCIPAL'
                                                ? t('ledger.debtPrincipal')
                                                : t('ledger.debtInterest')
                                            : t('ledger.splitItem', { index: idx + 1 }))}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    dir="ltr"
                                    sx={{ fontWeight: 600, flexShrink: 0 }}
                                >
                                    {formatDisplayAmount(
                                        split.amount,
                                        currency,
                                        numberFormat
                                    )}
                                </Typography>
                            </Stack>
                        ))}
                    </Stack>
                </Collapse>
            )}
        </ListItem>
    );
}