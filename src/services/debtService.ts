// src/services/debtService.ts
import { db } from '../db/database';
import type {
  Contact,
  DebtContract,
  DebtContractStatus,
  DebtContractType,
  DebtInstallment,
  Transaction,
  TransactionDirection,
  TransactionSplit,
} from '../db/types';
import { createTransaction, type NewSplitInput } from './transactionService';

export interface CreateDebtContractParams {
  contactId: number;
  title: string;
  contractType: DebtContractType;
  principalAmount: number;          // Integer minor units
  notes?: string;                   // Free-text (Persian digits allowed)
  startDate?: number;               // Unix epoch (ms)
  nextDueDate?: number;             // Unix epoch (ms)
  /**
   * Optional: if provided, records the initial money movement in this account
   * (OUTFLOW for LENT, INFLOW for BORROWED/LOAN) without double-counting principal.
   */
  disburseAccountId?: number;
  tagIds?: number[];
  /**
   * Optional: auto-generate a monthly installment schedule upon creation.
   */
  installmentPlan?: {
    count: number;                  // Number of installments (e.g., 12, 24)
    firstDueDate: number;           // Unix epoch (ms)
    expectedAmountPerInstallment?: number; // Defaults to principalAmount / count
  };
}

export type DebtRecordAction = 'REPAYMENT' | 'ADD_PRINCIPAL';

export interface AddDebtRecordParams {
  debtContractId: number;
  action: DebtRecordAction;
  accountId: number;
  principalAmount: number;          // Integer minor units (> 0)
  interestAmount?: number;          // Optional interest/fee split (minor units)
  interestCategoryId?: number;      // Optional category for interest expense/income
  transactionDate?: number;         // Unix epoch (ms)
  tagIds?: number[];
  description?: string;             // Free-text (Persian digits allowed)
}

export interface PayInstallmentParams {
  installmentId: number;
  accountId: number;
  principalPaid: number;            // Integer minor units (> 0)
  interestPaid?: number;            // Optional interest split (minor units)
  interestCategoryId?: number;
  paymentDate?: number;
  tagIds?: number[];
  description?: string;
}

export interface DebtRecordHistoryItem {
  transaction: Transaction;
  splits: TransactionSplit[];
  principalDelta: number;           // Negative = reduced debt, Positive = increased debt
  interestAmount: number;
}

export interface DebtContractDetails {
  contract: DebtContract;
  contact?: Contact;
  records: DebtRecordHistoryItem[];
  installments: DebtInstallment[];
  totalPrincipalRepaid: number;
  totalInterestPaid: number;
}

export interface ContactDebtSummary {
  contactId: number;
  totalLentRemaining: number;       // What this contact owes you
  totalBorrowedRemaining: number;   // What you owe this contact
  /**
   * Positive = contact owes you net; Negative = you owe contact net.
   */
  netBalance: number;
  activeContractCount: number;
}

function addCalendarMonths(epochMs: number, monthsToAdd: number): number {
  const date = new Date(epochMs);
  date.setMonth(date.getMonth() + monthsToAdd);
  return date.getTime();
}

function getDirectionForAction(
  contractType: DebtContractType,
  action: DebtRecordAction
): TransactionDirection {
  const isLent = contractType === 'LENT';
  if (action === 'REPAYMENT') {
    return isLent ? 'INFLOW' : 'OUTFLOW';
  }
  // ADD_PRINCIPAL
  return isLent ? 'OUTFLOW' : 'INFLOW';
}

export async function createDebtContract(
  params: CreateDebtContractParams
): Promise<{ debtContractId: number; disbursementTransactionId?: number }> {
  const {
    contactId,
    title,
    contractType,
    principalAmount,
    notes,
    startDate = Date.now(),
    nextDueDate,
    disburseAccountId,
    tagIds = [],
    installmentPlan,
  } = params;

  if (!Number.isInteger(principalAmount) || principalAmount <= 0) {
    throw new Error('principalAmount must be a positive integer (minor units).');
  }

  return db.transaction(
    'rw',
    [
      db.accounts,
      db.contacts,
      db.debtContracts,
      db.debtInstallments,
      db.transactions,
      db.transactionSplits,
    ],
    async () => {
      const contact = await db.contacts.get(contactId);
      if (!contact) {
        throw new Error(`Contact #${contactId} not found.`);
      }

      const computedNextDue =
        nextDueDate ?? installmentPlan?.firstDueDate;

      const debtContractId = await db.debtContracts.add({
        contactId,
        title: title.trim(),
        contractType,
        principalAmount,
        remainingAmount: principalAmount,
        status: 'ACTIVE',
        nextDueDate: computedNextDue,
        notes,
        createdAt: startDate,
      });

      // Optional initial disbursement transaction
      let disbursementTransactionId: number | undefined;
      if (disburseAccountId !== undefined) {
        const direction = getDirectionForAction(contractType, 'ADD_PRINCIPAL');

        disbursementTransactionId = await db.transactions.add({
          accountId: disburseAccountId,
          direction,
          totalAmount: principalAmount,
          transactionDate: startDate,
          contactId,
          tagIds,
          description: notes ?? `Initial ${contractType.toLowerCase()}: ${title}`,
          createdAt: Date.now(),
        });

        await db.transactionSplits.add({
          transactionId: disbursementTransactionId,
          amount: principalAmount,
          debtContractId,
          debtRole: 'PRINCIPAL',
          description: 'Initial principal',
        });

        const delta = direction === 'INFLOW' ? principalAmount : -principalAmount;
        await db.accounts.where('id').equals(disburseAccountId).modify((acc) => {
          acc.cachedBalance += delta;
        });
      }

      // Optional monthly installment schedule
      if (installmentPlan && installmentPlan.count > 0) {
        const { count, firstDueDate, expectedAmountPerInstallment } = installmentPlan;
        const baseAmount =
          expectedAmountPerInstallment ?? Math.floor(principalAmount / count);
        const remainder =
          expectedAmountPerInstallment !== undefined
            ? 0
            : principalAmount - baseAmount * count;

        const installments: DebtInstallment[] = [];
        const now = Date.now();

        for (let i = 0; i < count; i++) {
          const dueDate = addCalendarMonths(firstDueDate, i);
          const expectedAmount =
            i === count - 1 ? baseAmount + remainder : baseAmount;

          installments.push({
            debtContractId,
            installmentNumber: i + 1,
            dueDate,
            expectedAmount,
            paidAmount: 0,
            status: dueDate < now ? 'OVERDUE' : 'PENDING',
          });
        }

        await db.debtInstallments.bulkAdd(installments);
      }

      return { debtContractId, disbursementTransactionId };
    }
  );
}

/**
 * Adds a child record inside an existing DebtContract (Expense Manager pattern):
 * - REPAYMENT: reduces remainingAmount (auto-clears at 0)
 * - ADD_PRINCIPAL: adds more lent/borrowed money to the same contract
 */
export async function addDebtRecord(
  params: AddDebtRecordParams
): Promise<number> {
  const {
    debtContractId,
    action,
    accountId,
    principalAmount,
    interestAmount = 0,
    interestCategoryId,
    transactionDate = Date.now(),
    tagIds = [],
    description,
  } = params;

  if (!Number.isInteger(principalAmount) || principalAmount <= 0) {
    throw new Error('principalAmount must be a positive integer (minor units).');
  }
  if (!Number.isInteger(interestAmount) || interestAmount < 0) {
    throw new Error('interestAmount must be a non-negative integer (minor units).');
  }

  return db.transaction(
    'rw',
    [db.accounts, db.transactions, db.transactionSplits, db.debtContracts],
    async () => {
      const contract = await db.debtContracts.get(debtContractId);
      if (!contract) {
        throw new Error(`DebtContract #${debtContractId} not found.`);
      }

      const direction = getDirectionForAction(contract.contractType, action);
      const splits: NewSplitInput[] = [
        {
          amount: principalAmount,
          debtContractId,
          debtRole: 'PRINCIPAL',
          description,
        },
      ];

      if (interestAmount > 0) {
        splits.push({
          amount: interestAmount,
          categoryId: interestCategoryId,
          debtContractId,
          debtRole: 'INTEREST',
          description: description ? `${description} (Interest)` : 'Interest / Fee',
        });
      }

      // createTransaction atomically updates account cachedBalance & debt remainingAmount
      const txId = await createTransaction({
        transaction: {
          accountId,
          direction,
          transactionDate,
          contactId: contract.contactId,
          tagIds,
          description:
            description ??
            `${action === 'REPAYMENT' ? 'Payment' : 'Added principal'} - ${contract.title}`,
        },
        splits,
      });

      // If adding more principal, also increase contract's total principalAmount
      if (action === 'ADD_PRINCIPAL') {
        await db.debtContracts.where('id').equals(debtContractId).modify((c) => {
          c.principalAmount += principalAmount;
          if (c.status === 'CLEARED' && c.remainingAmount > 0) {
            c.status = 'ACTIVE';
          }
        });
      }

      return txId;
    }
  );
}

/**
 * One-click installment payment: records an atomic PRINCIPAL (+ optional INTEREST)
 * split transaction, marks the installment PAID/PARTIAL, and updates nextDueDate.
 */
export async function payDebtInstallment(
  params: PayInstallmentParams
): Promise<number> {
  const {
    installmentId,
    accountId,
    principalPaid,
    interestPaid = 0,
    interestCategoryId,
    paymentDate = Date.now(),
    tagIds = [],
    description,
  } = params;

  return db.transaction(
    'rw',
    [
      db.accounts,
      db.transactions,
      db.transactionSplits,
      db.debtContracts,
      db.debtInstallments,
    ],
    async () => {
      const installment = await db.debtInstallments.get(installmentId);
      if (!installment) {
        throw new Error(`DebtInstallment #${installmentId} not found.`);
      }

      const txId = await addDebtRecord({
        debtContractId: installment.debtContractId,
        action: 'REPAYMENT',
        accountId,
        principalAmount: principalPaid,
        interestAmount: interestPaid,
        interestCategoryId,
        transactionDate: paymentDate,
        tagIds,
        description:
          description ?? `Installment #${installment.installmentNumber}`,
      });

      const totalPaidForRow = installment.paidAmount + principalPaid + interestPaid;
      const nextInstallmentStatus =
        totalPaidForRow >= installment.expectedAmount ? 'PAID' : 'PARTIAL';

      await db.debtInstallments.update(installmentId, {
        paidAmount: totalPaidForRow,
        status: nextInstallmentStatus,
        paymentTransactionId: txId,
      });

      // Advance contract.nextDueDate to the earliest remaining unpaid installment
      const upcoming = (
        await db.debtInstallments
          .where('debtContractId')
          .equals(installment.debtContractId)
          .sortBy('dueDate')
      ).find((row) => row.status !== 'PAID');

      await db.debtContracts.update(installment.debtContractId, {
        nextDueDate: upcoming?.dueDate,
      });

      return txId;
    }
  );
}

/**
 * Manual status override (e.g., FORGIVEN or ARCHIVED) without touching bank balances.
 */
export async function setDebtContractStatus(
  debtContractId: number,
  status: DebtContractStatus
): Promise<void> {
  await db.debtContracts.update(debtContractId, { status });
}

/**
 * Loads a DebtContract with its contact, chronological child records, and summary totals.
 */
export async function getDebtContractDetails(
  debtContractId: number
): Promise<DebtContractDetails | null> {
  const contract = await db.debtContracts.get(debtContractId);
  if (!contract) return null;

  const [contact, linkedSplits, installments] = await Promise.all([
    db.contacts.get(contract.contactId),
    db.transactionSplits.where('debtContractId').equals(debtContractId).toArray(),
    db.debtInstallments
      .where('debtContractId')
      .equals(debtContractId)
      .sortBy('installmentNumber'),
  ]);

  // Group splits by transactionId
  const splitsByTx = new Map<number, TransactionSplit[]>();
  for (const split of linkedSplits) {
    const group = splitsByTx.get(split.transactionId) ?? [];
    group.push(split);
    splitsByTx.set(split.transactionId, group);
  }

  const txIds = Array.from(splitsByTx.keys());
  const transactions = (await db.transactions.bulkGet(txIds)).filter(
    (t): t is Transaction => t !== undefined
  );

  let totalPrincipalRepaid = 0;
  let totalInterestPaid = 0;

  const records: DebtRecordHistoryItem[] = transactions
    .sort((a, b) => b.transactionDate - a.transactionDate)
    .map((tx) => {
      const txSplits = splitsByTx.get(tx.id!) ?? [];
      let principalDelta = 0;
      let interestAmount = 0;

      const isRepayment =
        (contract.contractType === 'LENT' && tx.direction === 'INFLOW') ||
        (contract.contractType !== 'LENT' && tx.direction === 'OUTFLOW');

      for (const s of txSplits) {
        if (s.debtRole === 'PRINCIPAL') {
          if (isRepayment) {
            principalDelta -= s.amount;
            totalPrincipalRepaid += s.amount;
          } else {
            principalDelta += s.amount;
          }
        } else if (s.debtRole === 'INTEREST') {
          interestAmount += s.amount;
          totalInterestPaid += s.amount;
        }
      }

      return {
        transaction: tx,
        splits: txSplits,
        principalDelta,
        interestAmount,
      };
    });

  return {
    contract,
    contact,
    records,
    installments,
    totalPrincipalRepaid,
    totalInterestPaid,
  };
}

/**
 * Calculates aggregate remaining debt balances across all ACTIVE contracts for a contact.
 */
export async function getContactDebtSummary(
  contactId: number
): Promise<ContactDebtSummary> {
  const activeContracts = (
    await db.debtContracts.where('contactId').equals(contactId).toArray()
  ).filter((c) => c.status === 'ACTIVE');

  let totalLentRemaining = 0;
  let totalBorrowedRemaining = 0;

  for (const c of activeContracts) {
    if (c.contractType === 'LENT') {
      totalLentRemaining += c.remainingAmount;
    } else {
      totalBorrowedRemaining += c.remainingAmount;
    }
  }

  return {
    contactId,
    totalLentRemaining,
    totalBorrowedRemaining,
    netBalance: totalLentRemaining - totalBorrowedRemaining,
    activeContractCount: activeContracts.length,
  };
}