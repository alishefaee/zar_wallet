// src/components/ledger/transaction-form/CreateTransactionDialog.tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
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
import { db } from '../../../core/db/database';
import type { Account, TransactionDirection } from '../../../core/db/types';
import {
    createTransaction,
    type NewSplitInput,
} from '@/core/services/transactionService';
import type { SmartCategoryOption } from '@/core/services/ledgerQueryService';
import {
    addAmounts,
    isPositiveAmount,
    normalizeAmountString,
} from '../../../core/utils/money';
import { CategoryPickerDialog } from '../CategoryPickerDialog';
import { SingleAmountFields } from './SingleAmountFields';
import { SplitRowsEditor } from '@/features/ledger/components/transaction-form/SplitRowsEditor';
import { TransactionMoreOptions } from '@/features/ledger/components/transaction-form/TransactionMoreOptions';
import type { PickerTarget, SplitDraftRow } from './types';

interface CreateTransactionDialogProps {
    open: boolean;
    defaultAccountId: number;
    initialDirection?: TransactionDirection;
    accounts: Account[];
    onClose: () => void;
}

function todayInputValue(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function CreateTransactionDialog({
    open,
    defaultAccountId,
    initialDirection = 'OUTFLOW',
    accounts,
    onClose,
}: CreateTransactionDialogProps) {
    const { t } = useTranslation();
    const nextRowIdRef = useRef(1);

    const [direction, setDirection] =
        useState<TransactionDirection>(initialDirection);
    const [amountStr, setAmountStr] = useState('');
    const [accountId, setAccountId] = useState<number>(defaultAccountId);
    const [toAccountId, setToAccountId] = useState<number | ''>('');
    const [selectedCategory, setSelectedCategory] =
        useState<SmartCategoryOption | null>(null);

    const [isSplitMode, setIsSplitMode] = useState(false);
    const [splitRows, setSplitRows] = useState<SplitDraftRow[]>([]);
    const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);

    const [showMore, setShowMore] = useState(false);
    const [dateStr, setDateStr] = useState(todayInputValue);
    const [contactId, setContactId] = useState<number | ''>('');
    const [tagIds, setTagIds] = useState<number[]>([]);
    const [description, setDescription] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const contacts = useLiveQuery(() => db.contacts.toArray(), []) ?? [];
    const tags = useLiveQuery(() => db.tags.toArray(), []) ?? [];
    const activeDebts =
        useLiveQuery(
            () => db.debtContracts.where('status').equals('ACTIVE').toArray(),
            []
        ) ?? [];
    const tagsEnabledRow = useLiveQuery(() => db.settings.get('tags_enabled'), []);
    const defaultTagRow = useLiveQuery(() => db.settings.get('default_tag_id'), []);
    const tagsEnabled = tagsEnabledRow?.value !== 'false';

    function createEmptySplitRow(
        initialAmount = '',
        initialCategory: SmartCategoryOption | null = null
    ): SplitDraftRow {
        return {
            key: `split-${nextRowIdRef.current++}`,
            amountStr: initialAmount,
            category: initialCategory,
            debtContractId: '',
            debtRole: 'PRINCIPAL',
            description: '',
        };
    }

    useEffect(() => {
        if (!open) return;
        setDirection(initialDirection);
        setAmountStr('');
        setAccountId(defaultAccountId);
        const otherAcc = accounts.find((a) => a.id !== defaultAccountId);
        setToAccountId(otherAcc?.id ?? '');
        setSelectedCategory(null);
        setIsSplitMode(false);
        setSplitRows([]);
        setPickerTarget(null);
        setShowMore(false);
        setDateStr(todayInputValue());
        setContactId('');
        setDescription('');
        setError(null);

        if (tagsEnabled && defaultTagRow?.value) {
            const parsed = Number(defaultTagRow.value);
            setTagIds(Number.isFinite(parsed) && parsed > 0 ? [parsed] : []);
        } else {
            setTagIds([]);
        }
    }, [open, initialDirection, defaultAccountId, accounts, tagsEnabled, defaultTagRow]);

    const transferTargets = accounts.filter((a) => a.id !== accountId);

    const splitTotal = useMemo(() => {
        let sum = '0';
        for (const row of splitRows) {
            const normalized = normalizeAmountString(row.amountStr);
            if (isPositiveAmount(normalized)) sum = addAmounts(sum, normalized);
        }
        return sum;
    }, [splitRows]);

    const activePickerCategoryId = useMemo(() => {
        if (pickerTarget === 'single') return selectedCategory?.category.id;
        if (pickerTarget) {
            return splitRows.find((r) => r.key === pickerTarget)?.category?.category.id;
        }
        return undefined;
    }, [pickerTarget, selectedCategory, splitRows]);

    function handleDirectionChange(nextDir: TransactionDirection) {
        setDirection(nextDir);
        setError(null);
        if (nextDir === 'TRANSFER' && isSplitMode) {
            setIsSplitMode(false);
            setSplitRows([]);
        }
    }

    function handleAccountChange(nextId: number) {
        setAccountId(nextId);
        if (toAccountId === nextId) {
            const fallback = accounts.find((a) => a.id !== nextId);
            setToAccountId(fallback?.id ?? '');
        }
    }

    function handleEnterSplitMode() {
        setError(null);
        setSplitRows([
            createEmptySplitRow(amountStr, selectedCategory),
            createEmptySplitRow(),
        ]);
        setIsSplitMode(true);
    }

    function handleExitSplitMode() {
        setError(null);
        const first = splitRows[0];
        if (first) {
            setAmountStr(first.amountStr);
            setSelectedCategory(first.category);
        }
        setIsSplitMode(false);
        setSplitRows([]);
    }

    function updateSplitRow(key: string, patch: Partial<SplitDraftRow>) {
        setSplitRows((prev) =>
            prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
        );
    }

    function removeSplitRow(key: string) {
        setSplitRows((prev) => {
            const next = prev.filter((row) => row.key !== key);
            if (next.length <= 1) {
                const remaining = next[0];
                setAmountStr(remaining?.amountStr ?? '');
                setSelectedCategory(remaining?.category ?? null);
                setIsSplitMode(false);
                return [];
            }
            return next;
        });
    }

    function handleCategoryPicked(option: SmartCategoryOption) {
        if (pickerTarget === 'single') {
            setSelectedCategory(option);
        } else if (pickerTarget) {
            updateSplitRow(pickerTarget, { category: option });
        }
    }

    async function handleSave() {
        setError(null);
        let splitsPayload: NewSplitInput[] = [];

        if (direction === 'TRANSFER') {
            const normalized = normalizeAmountString(amountStr);
            if (!isPositiveAmount(normalized)) {
                setError(t('ledger.errorInvalidAmount'));
                return;
            }
            if (!toAccountId || toAccountId === accountId) {
                setError(t('ledger.errorSelectToAccount'));
                return;
            }
            splitsPayload = [{ amount: normalized }];
        } else if (isSplitMode) {
            if (splitRows.length < 2) {
                setError(t('ledger.errorMinSplits'));
                return;
            }
            for (let i = 0; i < splitRows.length; i++) {
                const row = splitRows[i];
                const normalized = normalizeAmountString(row.amountStr);
                if (!isPositiveAmount(normalized)) {
                    setError(t('ledger.errorInvalidSplitAmount', { index: i + 1 }));
                    return;
                }
                const hasDebt = row.debtContractId !== '';
                if (!row.category?.category.id && !hasDebt) {
                    setError(t('ledger.errorSelectSplitCategory', { index: i + 1 }));
                    return;
                }
                splitsPayload.push({
                    amount: normalized,
                    categoryId: row.category?.category.id,
                    debtContractId: hasDebt ? Number(row.debtContractId) : undefined,
                    debtRole: hasDebt ? row.debtRole : undefined,
                    description: row.description.trim() || undefined,
                });
            }
        } else {
            const normalized = normalizeAmountString(amountStr);
            if (!isPositiveAmount(normalized)) {
                setError(t('ledger.errorInvalidAmount'));
                return;
            }
            if (!selectedCategory?.category.id) {
                setError(t('ledger.errorSelectCategory'));
                return;
            }
            splitsPayload = [
                { amount: normalized, categoryId: selectedCategory.category.id },
            ];
        }

        const parsedDate = Date.parse(`${dateStr}T12:00:00`);
        const transactionDate = Number.isFinite(parsedDate) ? parsedDate : Date.now();

        setBusy(true);
        try {
            await createTransaction({
                transaction: {
                    accountId,
                    toAccountId: direction === 'TRANSFER' ? Number(toAccountId) : undefined,
                    direction,
                    transactionDate,
                    contactId:
                        direction !== 'TRANSFER' && contactId !== ''
                            ? Number(contactId)
                            : undefined,
                    tagIds: tagsEnabled ? tagIds : [],
                    description: description.trim() || undefined,
                },
                splits: splitsPayload,
            });
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : t('errors.saveFailed'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <Dialog
                open={open}
                onClose={onClose}
                fullWidth
                maxWidth={isSplitMode ? 'sm' : 'xs'}
            >
                <DialogTitle>{t('ledger.newTransaction')}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {error && <Alert severity="error">{error}</Alert>}

                        <ToggleButtonGroup
                            exclusive
                            fullWidth
                            size="small"
                            value={direction}
                            onChange={(_, val: TransactionDirection | null) => {
                                if (val) handleDirectionChange(val);
                            }}
                        >
                            <ToggleButton value="OUTFLOW">{t('ledger.expense')}</ToggleButton>
                            <ToggleButton value="INFLOW">{t('ledger.income')}</ToggleButton>
                            <ToggleButton value="TRANSFER">{t('ledger.transfer')}</ToggleButton>
                        </ToggleButtonGroup>

                        {direction === 'TRANSFER' || !isSplitMode ? (
                            <SingleAmountFields
                                direction={direction}
                                amountStr={amountStr}
                                onAmountChange={setAmountStr}
                                toAccountId={toAccountId}
                                onToAccountChange={setToAccountId}
                                transferTargets={transferTargets}
                                selectedCategory={selectedCategory}
                                onOpenCategoryPicker={() => setPickerTarget('single')}
                            />
                        ) : (
                            <SplitRowsEditor
                                splitRows={splitRows}
                                splitTotal={splitTotal}
                                activeDebts={activeDebts}
                                onUpdateRow={updateSplitRow}
                                onRemoveRow={removeSplitRow}
                                onAddRow={() =>
                                    setSplitRows((prev) => [...prev, createEmptySplitRow()])
                                }
                                onPickCategory={setPickerTarget}
                            />
                        )}

                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                            }}
                        >
                            <Button
                                size="small"
                                variant="text"
                                onClick={() => setShowMore((prev) => !prev)}
                                sx={{ px: 0 }}
                            >
                                {showMore ? t('ledger.lessOptions') : t('ledger.moreOptions')}
                            </Button>

                            {direction !== 'TRANSFER' && (
                                <Button
                                    size="small"
                                    variant="text"
                                    onClick={
                                        isSplitMode ? handleExitSplitMode : handleEnterSplitMode
                                    }
                                    sx={{ px: 0 }}
                                >
                                    {isSplitMode
                                        ? t('ledger.singleAmountMode')
                                        : t('ledger.splitTransaction')}
                                </Button>
                            )}
                        </Box>

                        <TransactionMoreOptions
                            open={showMore}
                            direction={direction}
                            accounts={accounts}
                            accountId={accountId}
                            onAccountChange={handleAccountChange}
                            dateStr={dateStr}
                            onDateChange={setDateStr}
                            contacts={contacts}
                            contactId={contactId}
                            onContactChange={setContactId}
                            tagsEnabled={tagsEnabled}
                            tags={tags}
                            tagIds={tagIds}
                            onToggleTag={(id) =>
                                setTagIds((prev) =>
                                    prev.includes(id)
                                        ? prev.filter((item) => item !== id)
                                        : [...prev, id]
                                )
                            }
                            description={description}
                            onDescriptionChange={setDescription}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>{t('common.cancel')}</Button>
                    <Button variant="contained" disabled={busy} onClick={handleSave}>
                        {t('common.save')}
                    </Button>
                </DialogActions>
            </Dialog>

            <CategoryPickerDialog
                open={pickerTarget !== null}
                selectedCategoryId={activePickerCategoryId}
                onClose={() => setPickerTarget(null)}
                onSelect={handleCategoryPicked}
            />
        </>
    );
}