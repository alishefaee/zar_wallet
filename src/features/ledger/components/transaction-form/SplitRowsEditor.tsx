// src/components/ledger/transaction-form/SplitRowsEditor.tsx
import { useTranslation } from 'react-i18next';
import {
    Box,
    Button,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import type { SplitDraftRow } from '../../logic/transactionFormLogic';
import { sanitizeAmountInput } from '@/core/utils/money';
import type { DebtContract, DebtRole } from '@/core/db/types';

interface SplitRowsEditorProps {
    splitRows: SplitDraftRow[];
    splitTotal: string;
    activeDebts: DebtContract[];
    onUpdateRow: (key: string, patch: Partial<SplitDraftRow>) => void;
    onRemoveRow: (key: string) => void;
    onAddRow: () => void;
    onPickCategory: (rowKey: string) => void;
}

export function SplitRowsEditor({
    splitRows,
    splitTotal,
    activeDebts,
    onUpdateRow,
    onRemoveRow,
    onAddRow,
    onPickCategory,
}: SplitRowsEditorProps) {
    const { t } = useTranslation();

    return (
        <Stack spacing={1.5}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 1.5,
                    py: 1,
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                }}
            >
                <Typography variant="body2" color="text.secondary">
                    {t('ledger.splitTotal')}
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }} dir="ltr">
                    {splitTotal}
                </Typography>
            </Box>

            {splitRows.map((row, index) => (
                <Paper key={row.key} variant="outlined" sx={{ p: 1.5 }}>
                    <Stack spacing={1.25}>
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                            }}
                        >
                            <Typography
                                variant="caption"
                                sx={{ fontWeight: 600 }}
                                color="text.secondary"
                            >
                                {t('ledger.splitItem', { index: index + 1 })}
                            </Typography>
                            <Button
                                size="small"
                                color="error"
                                onClick={() => onRemoveRow(row.key)}
                                sx={{ minWidth: 'auto', px: 1 }}
                            >
                                {t('common.remove')}
                            </Button>
                        </Box>

                        <TextField
                            size="small"
                            label={t('ledger.amount')}
                            value={row.amountStr}
                            onChange={(e) =>
                                onUpdateRow(row.key, {
                                    amountStr: sanitizeAmountInput(e.target.value),
                                })
                            }
                            onPaste={(e) => {
                                e.preventDefault();
                                onUpdateRow(row.key, {
                                    amountStr: sanitizeAmountInput(
                                        e.clipboardData.getData('text')
                                    ),
                                });
                            }}
                            placeholder="0.00"
                            slotProps={{
                                htmlInput: { inputMode: 'decimal', dir: 'ltr' },
                            }}
                            fullWidth
                        />

                        <Button
                            variant="outlined"
                            size="small"
                            fullWidth
                            onClick={() => onPickCategory(row.key)}
                            sx={{ justifyContent: 'space-between', py: 1 }}
                        >
                            <Typography
                                variant="body2"
                                sx={{
                                    color: row.category
                                        ? 'text.primary'
                                        : 'text.secondary',
                                }}
                            >
                                {row.category
                                    ? row.category.displayLabel
                                    : t('ledger.selectCategory')}
                            </Typography>
                        </Button>

                        {activeDebts.length > 0 && (
                            <Stack direction="row" spacing={1}>
                                <FormControl fullWidth size="small">
                                    <InputLabel id={`debt-label-${row.key}`}>
                                        {t('ledger.linkedDebt')}
                                    </InputLabel>
                                    <Select
                                        labelId={`debt-label-${row.key}`}
                                        label={t('ledger.linkedDebt')}
                                        value={row.debtContractId}
                                        onChange={(e) => {
                                            const val = String(e.target.value);
                                            onUpdateRow(row.key, {
                                                debtContractId:
                                                    val === '' ? '' : Number(val),
                                            });
                                        }}
                                    >
                                        <MenuItem value="">
                                            {t('common.none')}
                                        </MenuItem>
                                        {activeDebts.map((debt) => (
                                            <MenuItem key={debt.id} value={debt.id}>
                                                {debt.title}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>

                                {row.debtContractId !== '' && (
                                    <FormControl size="small" sx={{ minWidth: 120 }}>
                                        <InputLabel id={`role-label-${row.key}`}>
                                            {t('ledger.debtRole')}
                                        </InputLabel>
                                        <Select
                                            labelId={`role-label-${row.key}`}
                                            label={t('ledger.debtRole')}
                                            value={row.debtRole}
                                            onChange={(e) =>
                                                onUpdateRow(row.key, {
                                                    debtRole: e.target
                                                        .value as DebtRole,
                                                })
                                            }
                                        >
                                            <MenuItem value="PRINCIPAL">
                                                {t('ledger.debtPrincipal')}
                                            </MenuItem>
                                            <MenuItem value="INTEREST">
                                                {t('ledger.debtInterest')}
                                            </MenuItem>
                                        </Select>
                                    </FormControl>
                                )}
                            </Stack>
                        )}

                        <TextField
                            size="small"
                            label={t('ledger.splitNote')}
                            value={row.description}
                            onChange={(e) =>
                                onUpdateRow(row.key, {
                                    description: e.target.value,
                                })
                            }
                            fullWidth
                        />
                    </Stack>
                </Paper>
            ))}

            <Button size="small" variant="outlined" onClick={onAddRow}>
                {t('ledger.addSplit')}
            </Button>
        </Stack>
    );
}