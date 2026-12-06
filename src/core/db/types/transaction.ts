// src/db/types/transaction.ts
import type { DecimalAmount, UnixTimestamp } from './common';

export type TransactionDirection = 'INFLOW' | 'OUTFLOW' | 'TRANSFER';

export interface Transaction {
  id?: number;
  accountId: number;
  toAccountId?: number;         // Populated when direction === 'TRANSFER'
  direction: TransactionDirection;
  totalAmount: DecimalAmount;   // Derived exact Big.js sum of TransactionSplits
  transactionDate: UnixTimestamp;
  contactId?: number;
  tagIds: number[];             // MultiEntry indexed in Dexie
  description?: string;         // Free-text (Persian digits allowed)
  createdAt: UnixTimestamp;
}

export type DebtRole = 'PRINCIPAL' | 'INTEREST';

export interface TransactionSplit {
  id?: number;
  transactionId: number;
  amount: DecimalAmount;
  categoryId?: number;
  debtContractId?: number;
  debtRole?: DebtRole;
  description?: string;         // Free-text (Persian digits allowed)
}