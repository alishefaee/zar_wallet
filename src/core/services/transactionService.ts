// src/services/transactionService.ts
import { db } from '@/core/db/database';
import type {
  DebtContractType,
  Transaction,
  TransactionDirection,
  TransactionSplit,
} from '@/core/db/types';
import {
  addAmounts,
  cmpAmounts,
  isPositiveAmount,
  maxZero,
  normalizeAmountString,
  subAmounts,
} from '../utils/money';

export type NewTransactionInput = Omit<Transaction, 'id' | 'totalAmount' | 'createdAt'>;
export type NewSplitInput = Omit<TransactionSplit, 'id' | 'transactionId'>;

export interface CreateTransactionParams {
  transaction: NewTransactionInput;
  splits: NewSplitInput[];
}

export interface UpdateTransactionParams {
  transactionId: number;
  transaction: NewTransactionInput;
  splits: NewSplitInput[];
}

function isRepaymentDirection(
  contractType: DebtContractType,
  direction: TransactionDirection
): boolean {
  return contractType === 'LENT' ? direction === 'INFLOW' : direction === 'OUTFLOW';
}

function validateAndNormalize(
  tx: NewTransactionInput,
  splits: NewSplitInput[]
): { totalAmount: string; normalizedSplits: NewSplitInput[] } {
  if (!splits.length) {
    throw new Error('A transaction must contain at least one split.');
  }

  let totalAmount = '0';
  const normalizedSplits: NewSplitInput[] = [];

  for (const split of splits) {
    const normalized = normalizeAmountString(split.amount);
    if (!isPositiveAmount(normalized)) {
      throw new Error('Each split amount must be greater than zero.');
    }
    totalAmount = addAmounts(totalAmount, normalized);
    normalizedSplits.push({ ...split, amount: normalized });
  }

  if (tx.direction === 'TRANSFER') {
    if (!tx.toAccountId) {
      throw new Error('TRANSFER transactions require a toAccountId.');
    }
    if (tx.toAccountId === tx.accountId) {
      throw new Error('Source and destination accounts must be different.');
    }
  }

  return { totalAmount, normalizedSplits };
}

async function applyLedgerEffects(
  direction: TransactionDirection,
  accountId: number,
  toAccountId: number | undefined,
  totalAmount: string,
  splits: Array<Pick<TransactionSplit, 'amount' | 'debtContractId' | 'debtRole'>>,
  isReverse: boolean
): Promise<void> {
  const applyDelta = (current: string, delta: string, isAdd: boolean) =>
    isAdd !== isReverse ? addAmounts(current, delta) : subAmounts(current, delta);

  // 1. Update account cached balances
  if (direction === 'INFLOW') {
    await db.accounts.where('id').equals(accountId).modify((acc) => {
      acc.cachedBalance = applyDelta(acc.cachedBalance, totalAmount, true);
    });
  } else if (direction === 'OUTFLOW') {
    await db.accounts.where('id').equals(accountId).modify((acc) => {
      acc.cachedBalance = applyDelta(acc.cachedBalance, totalAmount, false);
    });
  } else if (direction === 'TRANSFER' && toAccountId) {
    await db.accounts.where('id').equals(accountId).modify((acc) => {
      acc.cachedBalance = applyDelta(acc.cachedBalance, totalAmount, false);
    });
    await db.accounts.where('id').equals(toAccountId).modify((acc) => {
      acc.cachedBalance = applyDelta(acc.cachedBalance, totalAmount, true);
    });
  }

  // 2. Update debt contract remaining principal
  for (const split of splits) {
    if (!split.debtContractId || split.debtRole !== 'PRINCIPAL') continue;

    const contract = await db.debtContracts.get(split.debtContractId);
    if (!contract) continue;

    const reducesDebt = isRepaymentDirection(contract.contractType, direction);
    const nextRemaining = maxZero(
      applyDelta(contract.remainingAmount, split.amount, !reducesDebt)
    );

    let nextStatus = contract.status;
    if (contract.status === 'ACTIVE' && cmpAmounts(nextRemaining, '0') === 0) {
      nextStatus = 'CLEARED';
    } else if (contract.status === 'CLEARED' && cmpAmounts(nextRemaining, '0') > 0) {
      nextStatus = 'ACTIVE';
    }

    await db.debtContracts.update(split.debtContractId, {
      remainingAmount: nextRemaining,
      status: nextStatus,
    });
  }
}

export async function createTransaction({
  transaction,
  splits,
}: CreateTransactionParams): Promise<number> {
  const { totalAmount, normalizedSplits } = validateAndNormalize(transaction, splits);

  return db.transaction(
    'rw',
    [db.accounts, db.transactions, db.transactionSplits, db.debtContracts],
    async () => {
      const txId = await db.transactions.add({
        ...transaction,
        totalAmount,
        createdAt: Date.now(),
      });

      await db.transactionSplits.bulkAdd(
        normalizedSplits.map((s) => ({ ...s, transactionId: txId }))
      );

      await applyLedgerEffects(
        transaction.direction,
        transaction.accountId,
        transaction.toAccountId,
        totalAmount,
        normalizedSplits,
        false
      );

      return txId;
    }
  );
}

export async function updateTransaction({
  transactionId,
  transaction,
  splits,
}: UpdateTransactionParams): Promise<void> {
  const { totalAmount: nextTotal, normalizedSplits } = validateAndNormalize(
    transaction,
    splits
  );

  await db.transaction(
    'rw',
    [db.accounts, db.transactions, db.transactionSplits, db.debtContracts],
    async () => {
      const existingTx = await db.transactions.get(transactionId);
      if (!existingTx) throw new Error(`Transaction #${transactionId} not found.`);

      const existingSplits = await db.transactionSplits
        .where('transactionId')
        .equals(transactionId)
        .toArray();

      await applyLedgerEffects(
        existingTx.direction,
        existingTx.accountId,
        existingTx.toAccountId,
        existingTx.totalAmount,
        existingSplits,
        true
      );

      await db.transactions.update(transactionId, {
        ...transaction,
        totalAmount: nextTotal,
      });

      await db.transactionSplits
        .where('transactionId')
        .equals(transactionId)
        .delete();

      await db.transactionSplits.bulkAdd(
        normalizedSplits.map((s) => ({ ...s, transactionId }))
      );

      await applyLedgerEffects(
        transaction.direction,
        transaction.accountId,
        transaction.toAccountId,
        nextTotal,
        normalizedSplits,
        false
      );
    }
  );
}

export async function deleteTransaction(transactionId: number): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.accounts,
      db.transactions,
      db.transactionSplits,
      db.debtContracts,
      db.debtInstallments,
    ],
    async () => {
      const existingTx = await db.transactions.get(transactionId);
      if (!existingTx) return;

      const existingSplits = await db.transactionSplits
        .where('transactionId')
        .equals(transactionId)
        .toArray();

      await applyLedgerEffects(
        existingTx.direction,
        existingTx.accountId,
        existingTx.toAccountId,
        existingTx.totalAmount,
        existingSplits,
        true
      );

      await db.debtInstallments
        .where('paymentTransactionId')
        .equals(transactionId)
        .modify((inst) => {
          inst.paidAmount = '0';
          inst.status = inst.dueDate < Date.now() ? 'OVERDUE' : 'PENDING';
          inst.paymentTransactionId = undefined;
        });

      await db.transactionSplits
        .where('transactionId')
        .equals(transactionId)
        .delete();
      await db.transactions.delete(transactionId);
    }
  );
}