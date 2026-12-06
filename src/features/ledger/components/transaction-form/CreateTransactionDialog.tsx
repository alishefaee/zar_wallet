// src/features/ledger/components/transaction-form/CreateTransactionDialog.tsx
import { useTranslation } from 'react-i18next';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
} from '@mui/material';
import type { Account, TransactionDirection } from '@/core/db/types';
import { useTransactionForm } from '../../hooks/useTransactionForm';
import { CategoryPickerDialog } from '../CategoryPickerDialog';
import { SingleAmountFields } from './SingleAmountFields';
import { SplitRowsEditor } from './SplitRowsEditor';
import { TransactionMoreOptions } from './TransactionMoreOptions';

interface CreateTransactionDialogProps {
    open: boolean;
    defaultAccountId: number;
    initialDirection?: TransactionDirection;
    accounts: Account[];
    onClose: () => void;
}

export function CreateTransactionDialog({
    open,
    defaultAccountId,
    initialDirection = 'OUTFLOW',
    accounts,
    onClose,
}: CreateTransactionDialogProps) {
    const { t } = useTranslation();
    const form = useTransactionForm({
        open,
        defaultAccountId,
        initialDirection,
        accounts,
        onSaved: onClose,
    });

    return (
        <>
            <Dialog
                open={open}
                onClose={onClose}
                fullWidth
                maxWidth={form.isSplitMode ? 'sm' : 'xs'}
            >
                <DialogTitle>{t('ledger.newTransaction')}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {form.error && <Alert severity="error">{form.error}</Alert>}

                        <ToggleButtonGroup
                            exclusive
                            fullWidth
                            size="small"
                            value={form.direction}
                            onChange={(_, val: TransactionDirection | null) => {
                                if (val) form.changeDirection(val);
                            }}
                        >
                            <ToggleButton value="OUTFLOW">{t('ledger.expense')}</ToggleButton>
                            <ToggleButton value="INFLOW">{t('ledger.income')}</ToggleButton>
                            <ToggleButton value="TRANSFER">{t('ledger.transfer')}</ToggleButton>
                        </ToggleButtonGroup>

                        {form.direction === 'TRANSFER' || !form.isSplitMode ? (
                            <SingleAmountFields
                                direction={form.direction}
                                amountStr={form.amountStr}
                                onAmountChange={form.setAmountStr}
                                toAccountId={form.toAccountId}
                                onToAccountChange={form.setToAccountId}
                                transferTargets={form.transferTargets}
                                selectedCategory={form.selectedCategory}
                                onOpenCategoryPicker={() => form.setPickerTarget('single')}
                            />
                        ) : (
                            <SplitRowsEditor
                                splitRows={form.splitRows}
                                splitTotal={form.splitTotal}
                                activeDebts={form.activeDebts}
                                onUpdateRow={form.updateSplitRow}
                                onRemoveRow={form.removeSplitRow}
                                onAddRow={form.addSplitRow}
                                onPickCategory={form.setPickerTarget}
                            />
                        )}

                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Button
                                size="small"
                                variant="text"
                                onClick={() => form.setShowMore((p) => !p)}
                                sx={{ px: 0 }}
                            >
                                {form.showMore
                                    ? t('ledger.lessOptions')
                                    : t('ledger.moreOptions')}
                            </Button>

                            {form.direction !== 'TRANSFER' && (
                                <Button
                                    size="small"
                                    variant="text"
                                    onClick={
                                        form.isSplitMode
                                            ? form.exitSplitMode
                                            : form.enterSplitMode
                                    }
                                    sx={{ px: 0 }}
                                >
                                    {form.isSplitMode
                                        ? t('ledger.singleAmountMode')
                                        : t('ledger.splitTransaction')}
                                </Button>
                            )}
                        </Box>

                        <TransactionMoreOptions
                            open={form.showMore}
                            direction={form.direction}
                            accounts={accounts}
                            accountId={form.accountId}
                            onAccountChange={form.changeAccount}
                            dateStr={form.dateStr}
                            onDateChange={form.setDateStr}
                            contacts={form.contacts}
                            contactId={form.contactId}
                            onContactChange={form.setContactId}
                            tagsEnabled={form.tagsEnabled}
                            tags={form.tags}
                            tagIds={form.tagIds}
                            onToggleTag={form.toggleTag}
                            description={form.description}
                            onDescriptionChange={form.setDescription}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>{t('common.cancel')}</Button>
                    <Button variant="contained" disabled={form.busy} onClick={form.save}>
                        {t('common.save')}
                    </Button>
                </DialogActions>
            </Dialog>

            <CategoryPickerDialog
                open={form.pickerTarget !== null}
                selectedCategoryId={form.activePickerCategoryId}
                onClose={() => form.setPickerTarget(null)}
                onSelect={form.pickCategory}
            />
        </>
    );
}