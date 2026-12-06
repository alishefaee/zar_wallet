// src/services/debtService.ts
import Big from 'big.js';
import { db } from '@/core/db/database';
import type {
  DebtContractStatus,
  DebtContractType,
  DebtInstallment,
  DecimalAmount,
  TransactionDirection,
} from '@/core/db/types';
import {
  addAmounts,
  cmpAmounts,
  isPositiveAmount,
  normalizeAmountString,
} from '../utils/money';
import { createTransaction } from './transactionService';

export interface CreateDebtContractInput {
  contactId: number;
  title: string;
  contractType: DebtContractType;
  principalAmount: DecimalAmount;
  nextDueDate?: number;
  notes?: string;
  /** Optional: account where the initial loan money left (LENT) or arrived (BORROWED/LOAN) */
  disbursementAccountId?: number;
  disbursementDate?: number;
  /** Optional: auto-generate an installment schedule */
  installmentCount?: number;
  firstInstallmentDueDate?: number;
  installmentIntervalDays?: number;
}

export interface RecordDebtRepaymentInput {
  debtContractId: number;
  accountId: number;
  principalPaid: DecimalAmount;
  interestPaid?: DecimalAmount;
  interestCategoryId?: number;
  transactionDate?: number;
  description?: string;
  tagIds?: number[];
  /** Optional: link payment to a specific scheduled installment */
  installmentId?: number;
}

export async function createDebtContract(
  input: CreateDebtContractInput
): Promise<number> {
  const principal = normalizeAmountString(input.principalAmount);
  if (!isPositiveAmount(principal)) {
    throw new Error('Principal amount must be greater than zero.');
  }

  const now = Date.now();

  return db.transaction(
    'rw',
    [
      db.debtContracts,
      db.debtInstallments,
      db.accounts,
      db.transactions,
      db.transactionSplits,
    ],
    async () => {
      const contractId = await db.debtContracts.add({
        contactId: input.contactId,
        title: input.title.trim(),
        contractType: input.contractType,
        principalAmount: principal,
        remainingAmount: principal,
        status: 'ACTIVE',
        nextDueDate: input.nextDueDate ?? input.firstInstallmentDueDate,
        notes: input.notes?.trim() || undefined,
        createdAt: now,
      });

      // Optional: Generate installment schedule
      if (input.installmentCount && input.installmentCount > 0) {
        const count = input.installmentCount;
        const start = input.firstInstallmentDueDate ?? now;
        const intervalMs = (input.installmentIntervalDays ?? 30) * 86_400_000;

        const baseInstallment = new Big(principal).div(count).round(2);
        let allocated = new Big(0);
        const rows: Omit<DebtInstallment, 'id'>[] = [];

        for (let i = 1; i <= count; i++) {
          const isLast = i === count;
          const expected = isLast
            ? new Big(principal).minus(allocated).toFixed()
            : baseInstallment.toFixed();
          allocated = allocated.plus(expected);

          rows.push({
            debtContractId: contractId,
            installmentNumber: i,
            dueDate: start + (i - 1) * intervalMs,
            expectedAmount: expected,
            paidAmount: '0',
            status: 'PENDING',
          });
        }

        await db.debtInstallments.bulkAdd(rows);
      }

      // Optional: Record initial disbursement transaction
      if (input.disbursementAccountId) {
        const direction: TransactionDirection =
          input.contractType === 'LENT' ? 'OUTFLOW' : 'INFLOW';

        const txId = await db.transactions.add({
          accountId: input.disbursementAccountId,
          direction,
          totalAmount: principal,
          transactionDate: input.disbursementDate ?? now,
          contactId: input.contactId,
          tagIds: [],
          description: input.notes ?? input.title,
          createdAt: now,
        });

        await db.transactionSplits.add({
          transactionId: txId,
          amount: principal,
          debtContractId: contractId,
          debtRole: 'PRINCIPAL',
        });

        await db.accounts
          .where('id')
          .equals(input.disbursementAccountId)
          .modify((acc) => {
            acc.cachedBalance =
              direction === 'INFLOW'
                ? addAmounts(acc.cachedBalance, principal)
                : new Big(acc.cachedBalance || '0').minus(principal).toFixed();
          });
      }

      return contractId;
    }
  );
}

export async function recordDebtRepayment(
  input: RecordDebtRepaymentInput
): Promise<number> {
  const contract = await db.debtContracts.get(input.debtContractId);
  if (!contract) {
    throw new Error(`Debt contract #${input.debtContractId} not found.`);
  }

  const principal = normalizeAmountString(input.principalPaid);
  const interest = input.interestPaid
    ? normalizeAmountString(input.interestPaid)
    : '0';

  if (!isPositiveAmount(principal) && !isPositiveAmount(interest)) {
    throw new Error('Repayment amount must be greater than zero.');
  }

  const direction: TransactionDirection =
    contract.contractType === 'LENT' ? 'INFLOW' : 'OUTFLOW';

  const splits: Array<{
    amount: DecimalAmount;
    categoryId?: number;
    debtContractId?: number;
    debtRole?: 'PRINCIPAL' | 'INTEREST';
  }> = [];

  if (isPositiveAmount(principal)) {
    splits.push({
      amount: principal,
      debtContractId: contract.id,
      debtRole: 'PRINCIPAL',
    });
  }

  if (isPositiveAmount(interest)) {
    splits.push({
      amount: interest,
      categoryId: input.interestCategoryId,
      debtContractId: contract.id,
      debtRole: 'INTEREST',
    });
  }

  const txId = await createTransaction({
    transaction: {
      accountId: input.accountId,
      direction,
      transactionDate: input.transactionDate ?? Date.now(),
      contactId: contract.contactId,
      tagIds: input.tagIds ?? [],
      description: input.description,
    },
    splits,
  });

  if (input.installmentId) {
    const inst = await db.debtInstallments.get(input.installmentId);
    if (inst) {
      const totalPaid = addAmounts(
        inst.paidAmount,
        addAmounts(principal, interest)
      );
      const isFullyPaid = cmpAmounts(totalPaid, inst.expectedAmount) >= 0;

      await db.debtInstallments.update(input.installmentId, {
        paidAmount: totalPaid,
        status: isFullyPaid ? 'PAID' : 'PARTIAL',
        paymentTransactionId: txId,
      });
    }
  }

  return txId;
}

export async function updateDebtStatus(
  debtContractId: number,
  status: DebtContractStatus
): Promise<void> {
  await db.debtContracts.update(debtContractId, { status });
}