// src/db/types/debt.ts
import type { DecimalAmount, UnixTimestamp } from './common';

export type DebtContractType =
  | 'LENT'
  | 'BORROWED'
  | 'MORTGAGE'
  | 'BANK_LOAN'
  | 'BNPL';

export type DebtContractStatus =
  | 'ACTIVE'
  | 'CLEARED'
  | 'FORGIVEN'
  | 'ARCHIVED';

export interface DebtContract {
  id?: number;
  contactId: number;
  title: string;
  contractType: DebtContractType;
  principalAmount: DecimalAmount;
  remainingAmount: DecimalAmount;
  status: DebtContractStatus;
  nextDueDate?: UnixTimestamp;
  notes?: string;
  createdAt: UnixTimestamp;
}

export type InstallmentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';

export interface DebtInstallment {
  id?: number;
  debtContractId: number;
  installmentNumber: number;
  dueDate: UnixTimestamp;
  expectedAmount: DecimalAmount;
  paidAmount: DecimalAmount;
  status: InstallmentStatus;
  paymentTransactionId?: number;
}