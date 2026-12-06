// src/features/ledger/hooks/useTransactionForm.ts
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { db } from '@/core/db/database';
import type { Account, TransactionDirection } from '@/core/db/types';
import { createTransaction } from '@/core/services/transactionService';
import type { SmartCategoryOption } from '@/core/services/ledgerQueryService';
import {
    buildSplitsPayload,
    computeSplitTotal,
    todayInputValue,
    type PickerTarget,
    type SplitDraftRow,
} from '../logic/transactionFormLogic';

interface UseTransactionFormArgs {
    open: boolean;
    defaultAccountId: number;
    initialDirection: TransactionDirection;
    accounts: Account[];
    onSaved: () => void;
}

export function useTransactionForm({
    open,
    defaultAccountId,
    initialDirection,
    accounts,
    onSaved,
}: UseTransactionFormArgs) {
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

    function createEmptyRow(
        amount = '',
        category: SmartCategoryOption | null = null
    ): SplitDraftRow {
        return {
            key: `split-${nextRowIdRef.current++}`,
            amountStr: amount,
            category,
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

    const transferTargets = useMemo(
        () => accounts.filter((a) => a.id !== accountId),
        [accounts, accountId]
    );

    const splitTotal = useMemo(() => computeSplitTotal(splitRows), [splitRows]);

    const activePickerCategoryId = useMemo(() => {
        if (pickerTarget === 'single') return selectedCategory?.category.id;
        if (pickerTarget) {
            return splitRows.find((r) => r.key === pickerTarget)?.category?.category.id;
        }
        return undefined;
    }, [pickerTarget, selectedCategory, splitRows]);

    function changeDirection(nextDir: TransactionDirection) {
        setDirection(nextDir);
        setError(null);
        if (nextDir === 'TRANSFER' && isSplitMode) {
            setIsSplitMode(false);
            setSplitRows([]);
        }
    }

    function changeAccount(nextId: number) {
        setAccountId(nextId);
        if (toAccountId === nextId) {
            const fallback = accounts.find((a) => a.id !== nextId);
            setToAccountId(fallback?.id ?? '');
        }
    }

    function enterSplitMode() {
        setError(null);
        setSplitRows([createEmptyRow(amountStr, selectedCategory), createEmptyRow()]);
        setIsSplitMode(true);
    }

    function exitSplitMode() {
        setError(null);
        if (splitRows[0]) {
            setAmountStr(splitRows[0].amountStr);
            setSelectedCategory(splitRows[0].category);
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
                setAmountStr(next[0]?.amountStr ?? '');
                setSelectedCategory(next[0]?.category ?? null);
                setIsSplitMode(false);
                return [];
            }
            return next;
        });
    }

    function addSplitRow() {
        setSplitRows((prev) => [...prev, createEmptyRow()]);
    }

    function pickCategory(option: SmartCategoryOption) {
        if (pickerTarget === 'single') setSelectedCategory(option);
        else if (pickerTarget) updateSplitRow(pickerTarget, { category: option });
    }

    function toggleTag(id: number) {
        setTagIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    }

    async function save() {
        setError(null);
        const result = buildSplitsPayload({
            direction,
            isSplitMode,
            amountStr,
            accountId,
            toAccountId,
            selectedCategory,
            splitRows,
        });

        if (!result.ok) {
            setError(t(result.error.key, result.error.params));
            return;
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
                splits: result.splits,
            });
            onSaved();
        } catch (err) {
            setError(err instanceof Error ? err.message : t('errors.saveFailed'));
        } finally {
            setBusy(false);
        }
    }

    return {
        direction,
        amountStr,
        accountId,
        toAccountId,
        selectedCategory,
        isSplitMode,
        splitRows,
        splitTotal,
        pickerTarget,
        activePickerCategoryId,
        showMore,
        dateStr,
        contactId,
        tagIds,
        description,
        error,
        busy,
        contacts,
        tags,
        activeDebts,
        tagsEnabled,
        transferTargets,
        setAmountStr,
        setToAccountId,
        setPickerTarget,
        setShowMore,
        setDateStr,
        setContactId,
        setDescription,
        changeDirection,
        changeAccount,
        enterSplitMode,
        exitSplitMode,
        updateSplitRow,
        removeSplitRow,
        addSplitRow,
        pickCategory,
        toggleTag,
        save,
    };
}