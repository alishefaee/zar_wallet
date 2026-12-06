// src/components/ledger/transaction-form/SingleAmountFields.tsx
import { useTranslation } from 'react-i18next';
import {
    Button,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    TextField,
    Typography,
} from '@mui/material';
import type { Account, TransactionDirection } from '../../../core/db/types';
import type { SmartCategoryOption } from '@/core/services/ledgerQueryService';
import { sanitizeAmountInput } from '../../../core/utils/money';

interface SingleAmountFieldsProps {
    direction: TransactionDirection;
    amountStr: string;
    onAmountChange: (value: string) => void;
    toAccountId: number | '';
    onToAccountChange: (id: number) => void;
    transferTargets: Account[];
    selectedCategory: SmartCategoryOption | null;
    onOpenCategoryPicker: () => void;
}

export function SingleAmountFields({
    direction,
    amountStr,
    onAmountChange,
    toAccountId,
    onToAccountChange,
    transferTargets,
    selectedCategory,
    onOpenCategoryPicker,
}: SingleAmountFieldsProps) {
    const { t } = useTranslation();

    return (
        <>
            <TextField
                label={t('ledger.amount')}
                value={amountStr}
                onChange={(e) => onAmountChange(sanitizeAmountInput(e.target.value))}
                onPaste={(e) => {
                    e.preventDefault();
                    onAmountChange(
                        sanitizeAmountInput(e.clipboardData.getData('text'))
                    );
                }}
                placeholder="0.00"
                slotProps={{ htmlInput: { inputMode: 'decimal', dir: 'ltr' } }}
                autoFocus
                fullWidth
            />

            {direction === 'TRANSFER' ? (
                <FormControl fullWidth size="small">
                    <InputLabel id="to-account-label">
                        {t('ledger.toAccount')}
                    </InputLabel>
                    <Select
                        labelId="to-account-label"
                        label={t('ledger.toAccount')}
                        value={toAccountId}
                        onChange={(e) => onToAccountChange(Number(e.target.value))}
                    >
                        {transferTargets.map((acc) => (
                            <MenuItem key={acc.id} value={acc.id}>
                                {acc.name}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
            ) : (
                <Button
                    variant="outlined"
                    fullWidth
                    onClick={onOpenCategoryPicker}
                    sx={{ justifyContent: 'space-between', py: 1.25 }}
                >
                    <Typography
                        variant="body2"
                        sx={{
                            color: selectedCategory
                                ? 'text.primary'
                                : 'text.secondary',
                        }}
                    >
                        {selectedCategory
                            ? selectedCategory.displayLabel
                            : t('ledger.selectCategory')}
                    </Typography>
                </Button>
            )}
        </>
    );
}