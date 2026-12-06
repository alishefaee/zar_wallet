// src/components/ledger/transaction-form/types.ts
import type { DebtRole } from '../../../core/db/types';
import type { SmartCategoryOption } from '@/core/services/ledgerQueryService';

export interface SplitDraftRow {
    key: string;
    amountStr: string;
    category: SmartCategoryOption | null;
    debtContractId: number | '';
    debtRole: DebtRole;
    description: string;
}

export type PickerTarget = 'single' | string | null;