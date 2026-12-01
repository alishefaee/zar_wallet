// src/services/transactionService.ts
import { db } from '../db/database';
import type {
  DebtContractType,
  Transaction,
  TransactionDirection,
  TransactionSplit,
} from '../db/types';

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
  if (contractType === 'LENT') {
    return direction === 'INFLOW';
  }
  // BORROWED, BANK_LOAN, MORTGAGE, BNPL
  return direction === 'OUTFLOW';
}

function validateInput(
  tx: NewTransactionInput,
  splits: NewSplitInput[]
): number {
  if (!splits.length) {
    throw new Error('A transaction must contain at least one split.');
  }

  let totalAmount = 0;
  for (const split of splits) {
    if (!Number.isInteger(split.amount) || split.amount <= 0) {
      throw new Error('Each split amount must be a positive integer (minor units).');
    }
    totalAmount += split.amount;
  }

  if (tx.direction === 'TRANSFER') {
    if (!tx.toAccountId) {
      throw new Error('TRANSFER transactions require a toAccountId.');
    }
    if (tx.toAccountId === tx.accountId) {
      throw new Error('Source and destination accounts must be different.');
    }
  }

  return totalAmount;
}

/**
 * Applies (multiplier = 1) or reverses (multiplier = -1) account balance
 * and debt principal effects for a transaction. Must run inside a Dexie rw transaction.
 */
async function applyLedgerEffects(
  direction: TransactionDirection,
  accountId: number,
  toAccountId: number | undefined,
  totalAmount: number,
  splits: Array<Pick<TransactionSplit, 'amount' | 'debtContractId' | 'debtRole'>>,
  multiplier: 1 | -1
): Promise<void> {
  // 1. Update account cached balances
  if (direction === 'INFLOW') {
    await db.accounts.where('id').equals(accountId).modify((acc) => {
      acc.cachedBalance += totalAmount * multiplier;
    });
  } else if (direction === 'OUTFLOW') {
    await db.accounts.where('id').equals(accountId).modify((acc) => {
      acc.cachedBalance -= totalAmount * multiplier;
    });
  } else if (direction === 'TRANSFER' && toAccountId) {
    await db.accounts.where('id').equals(accountId).modify((acc) => {
      acc.cachedBalance -= totalAmount * multiplier;
    });
    await db.accounts.where('id').equals(toAccountId).modify((acc) => {
      acc.cachedBalance += totalAmount * multiplier;
    });
  }

  // 2. Update debt contract remaining principal for PRINCIPAL splits
  for (const split of splits) {
    if (!split.debtContractId || split.debtRole !== 'PRINCIPAL') continue;

    const contract = await db.debtContracts.get(split.debtContractId);
    if (!contract) continue;

    const reducesDebt = isRepaymentDirection(contract.contractType, direction);
    const delta = (reducesDebt ? -split.amount : split.amount) * multiplier;
    const nextRemaining = Math.max(0, contract.remainingAmount + delta);

    let nextStatus = contract.status;
    if (contract.status === 'ACTIVE' && nextRemaining === 0) {
      nextStatus = 'CLEARED';
    } else if (contract.status === 'CLEARED' && nextRemaining > 0) {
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
  const totalAmount = validateInput(transaction, splits);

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
        splits.map((s) => ({
          ...s,
          transactionId: txId,
        }))
      );

      await applyLedgerEffects(
        transaction.direction,
        transaction.accountId,
        transaction.toAccountId,
        totalAmount,
        splits,
        1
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
  const nextTotal = validateInput(transaction, splits);

  await db.transaction(
    'rw',
    [db.accounts, db.transactions, db.transactionSplits, db.debtContracts],
    async () => {
      const existingTx = await db.transactions.get(transactionId);
      if (!existingTx) {
        throw new Error(`Transaction #${transactionId} not found.`);
      }

      const existingSplits = await db.transactionSplits
        .where('transactionId')
        .equals(transactionId)
        .toArray();

      // 1. Reverse previous ledger effects
      await applyLedgerEffects(
        existingTx.direction,
        existingTx.accountId,
        existingTx.toAccountId,
        existingTx.totalAmount,
        existingSplits,
        -1
      );

      // 2. Replace transaction header and splits
      await db.transactions.update(transactionId, {
        ...transaction,
        totalAmount: nextTotal,
      });

      await db.transactionSplits
        .where('transactionId')
        .equals(transactionId)
        .delete();

      await db.transactionSplits.bulkAdd(
        splits.map((s) => ({
          ...s,
          transactionId,
        }))
      );

      // 3. Apply updated ledger effects
      await applyLedgerEffects(
        transaction.direction,
        transaction.accountId,
        transaction.toAccountId,
        nextTotal,
        splits,
        1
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

      // 1. Reverse balances and debt principal
      await applyLedgerEffects(
        existingTx.direction,
        existingTx.accountId,
        existingTx.toAccountId,
        existingTx.totalAmount,
        existingSplits,
        -1
      );

      // 2. Unlink any debt installment that pointed to this payment
      await db.debtInstallments
        .where('paymentTransactionId')
        .equals(transactionId)
        .modify((inst) => {
          inst.paidAmount = 0;
          inst.status = inst.dueDate < Date.now() ? 'OVERDUE' : 'PENDING';
          inst.paymentTransactionId = undefined;
        });

      // 3. Delete splits and header
      await db.transactionSplits
        .where('transactionId')
        .equals(transactionId)
        .delete();
      await db.transactions.delete(transactionId);
    }
  );
}