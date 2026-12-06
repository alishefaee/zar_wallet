// src/features/ledger/logic/transactionFormLogic.ts
import type { DebtRole, TransactionDirection } from '@/core/db/types';
import type { NewSplitInput } from '@/core/services/transactionService';
import type { SmartCategoryOption } from '@/core/services/ledgerQueryService';
import {
    addAmounts,
    isPositiveAmount,
    normalizeAmountString,
} from '@/core/utils/money';

export interface SplitDraftRow {
    key: string;
    amountStr: string;
    category: SmartCategoryOption | null;
    debtContractId: number | '';
    debtRole: DebtRole;
    description: string;
}

export type PickerTarget = 'single' | string | null;

export interface FormValidationError {
    key: string;
    params?: Record<string, string | number>;
}

export type BuildSplitsResult =
    | { ok: true; splits: NewSplitInput[] }
    | { ok: false; error: FormValidationError };

export function todayInputValue(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function computeSplitTotal(rows: SplitDraftRow[]): string {
    let sum = '0';
    for (const row of rows) {
        const normalized = normalizeAmountString(row.amountStr);
        if (isPositiveAmount(normalized)) {
            sum = addAmounts(sum, normalized);
        }
    }
    return sum;
}

export function buildSplitsPayload(params: {
    direction: TransactionDirection;
    isSplitMode: boolean;
    amountStr: string;
    accountId: number;
    toAccountId: number | '';
    selectedCategory: SmartCategoryOption | null;
    splitRows: SplitDraftRow[];
}): BuildSplitsResult {
    const {
        direction,
        isSplitMode,
        amountStr,
        accountId,
        toAccountId,
        selectedCategory,
        splitRows,
    } = params;

    if (direction === 'TRANSFER') {
        const normalized = normalizeAmountString(amountStr);
        if (!isPositiveAmount(normalized)) {
            return { ok: false, error: { key: 'ledger.errorInvalidAmount' } };
        }
        if (!toAccountId || toAccountId === accountId) {
            return { ok: false, error: { key: 'ledger.errorSelectToAccount' } };
        }
        return { ok: true, splits: [{ amount: normalized }] };
    }

    if (isSplitMode) {
        if (splitRows.length < 2) {
            return { ok: false, error: { key: 'ledger.errorMinSplits' } };
        }
        const splits: NewSplitInput[] = [];
        for (let i = 0; i < splitRows.length; i++) {
            const row = splitRows[i];
            const normalized = normalizeAmountString(row.amountStr);
            if (!isPositiveAmount(normalized)) {
                return {
                    ok: false,
                    error: { key: 'ledger.errorInvalidSplitAmount', params: { index: i + 1 } },
                };
            }
            const hasDebt = row.debtContractId !== '';
            if (!row.category?.category.id && !hasDebt) {
                return {
                    ok: false,
                    error: { key: 'ledger.errorSelectSplitCategory', params: { index: i + 1 } },
                };
            }
            splits.push({
                amount: normalized,
                categoryId: row.category?.category.id,
                debtContractId: hasDebt ? Number(row.debtContractId) : undefined,
                debtRole: hasDebt ? row.debtRole : undefined,
                description: row.description.trim() || undefined,
            });
        }
        return { ok: true, splits };
    }

    const normalized = normalizeAmountString(amountStr);
    if (!isPositiveAmount(normalized)) {
        return { ok: false, error: { key: 'ledger.errorInvalidAmount' } };
    }
    if (!selectedCategory?.category.id) {
        return { ok: false, error: { key: 'ledger.errorSelectCategory' } };
    }
    return {
        ok: true,
        splits: [{ amount: normalized, categoryId: selectedCategory.category.id }],
    };
}