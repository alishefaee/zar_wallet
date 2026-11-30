// src/services/transactionService.ts
import { db } from '../db/database';
import type { Transaction, TransactionSplit } from '../db/types';

export interface CreateTransactionInput {
  transaction: Omit<Transaction, 'id' | 'createdAt' | 'totalAmount'>;
  splits: Omit<TransactionSplit, 'id' | 'transactionId'>[];
}

export async function createTransaction({ transaction, splits }: CreateTransactionInput): Promise<number> {
  // 1. Validate splits and derive totalAmount
  if (splits.length === 0) {
    throw new Error('A transaction must have at least one split.');
  }
  if (splits.some((s) => s.amount <= 0)) {
    throw new Error('Every split amount must be greater than zero.');
  }

  const totalAmount = splits.reduce((sum, s) => sum + s.amount, 0);

  return db.transaction(
    'rw',
    [db.accounts, db.transactions, db.transactionSplits, db.debtContracts],
    async () => {
      // 2. Save Transaction Header with derived totalAmount
      const txId = await db.transactions.add({
        ...transaction,
        totalAmount,
        createdAt: Date.now(),
      });

      // 3. Update Bank/Cash Account Balance
      const delta = transaction.direction === 'INFLOW' ? totalAmount : -totalAmount;
      await db.accounts.where('id').equals(transaction.accountId).modify((acc) => {
        acc.cachedBalance += delta;
      });

      if (transaction.direction === 'TRANSFER' && transaction.toAccountId) {
        await db.accounts.where('id').equals(transaction.toAccountId).modify((acc) => {
          acc.cachedBalance += totalAmount;
        });
      }

      // 4. Save Splits & Apply Debt Principal Adjustments
      const splitsToInsert: TransactionSplit[] = splits.map((s) => ({
        ...s,
        transactionId: txId,
      }));
      await db.transactionSplits.bulkAdd(splitsToInsert);

      for (const split of splits) {
        if (split.debtContractId && split.debtRole === 'PRINCIPAL') {
          await db.debtContracts.where('id').equals(split.debtContractId).modify((debt) => {
            const isRepayment =
              (debt.contractType === 'LENT' && transaction.direction === 'INFLOW') ||
              (debt.contractType !== 'LENT' && transaction.direction === 'OUTFLOW');

            if (isRepayment) {
              debt.remainingAmount = Math.max(0, debt.remainingAmount - split.amount);
              if (debt.remainingAmount === 0) {
                debt.status = 'CLEARED';
              }
            }
          });
        }
      }

      return txId;
    }
  );
}