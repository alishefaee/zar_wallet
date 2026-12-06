// src/services/ledgerQueryService.ts
import { db } from '@/core/db/database';
import type {
  Category,
  DecimalAmount,
  Transaction,
  TransactionDirection,
  TransactionSplit,
} from '@/core/db/types';
import { negateAmount, subAmounts } from '../utils/money';

export type LedgerFilterType = 'ALL' | TransactionDirection;

export interface LedgerListItem {
  transaction: Transaction;
  splits: TransactionSplit[];
  signedDelta: DecimalAmount;      // Exact signed Big.js decimal string
  balanceAfter: DecimalAmount;     // Exact account balance immediately after this tx
  primaryCategoryLabel: string;
  counterpartyAccountName?: string;
}

export interface PaginatedLedgerResult {
  items: LedgerListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
// todo: keep Monthly balance snapshots to reduce calculation for very old records.
export async function getAccountLedgerPage(params: {
  accountId: number;
  filterType?: LedgerFilterType;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedLedgerResult> {
  const { accountId, filterType = 'ALL', page = 1, pageSize = 20 } = params;

  const account = await db.accounts.get(accountId);
  if (!account) {
    return { items: [], totalCount: 0, page: 1, pageSize, totalPages: 1 };
  }

  const [allAccounts, allCategories, outgoingOrDirect, incomingTransfers] =
    await Promise.all([
      db.accounts.toArray(),
      db.categories.toArray(),
      db.transactions.where('accountId').equals(accountId).toArray(),
      db.transactions.where('toAccountId').equals(accountId).toArray(),
    ]);

  const accountMap = new Map(allAccounts.map((a) => [a.id!, a]));
  const categoryMap = new Map(allCategories.map((c) => [c.id!, c]));

  // Merge and deduplicate transactions touching this account
  const txById = new Map<number, Transaction>();
  for (const tx of outgoingOrDirect) txById.set(tx.id!, tx);
  for (const tx of incomingTransfers) txById.set(tx.id!, tx);

  // Sort newest first (tie-break by id DESC)
  const orderedTxs = Array.from(txById.values()).sort((a, b) => {
    if (b.transactionDate !== a.transactionDate) {
      return b.transactionDate - a.transactionDate;
    }
    return (b.id ?? 0) - (a.id ?? 0);
  });

  // Walk backwards from current cachedBalance using exact Big.js math
  let runningBalance: DecimalAmount = account.cachedBalance || '0';
  const enrichedAll: Array<{
    tx: Transaction;
    signedDelta: DecimalAmount;
    balanceAfter: DecimalAmount;
  }> = [];

  for (const tx of orderedTxs) {
    let signedDelta: DecimalAmount = '0';

    if (tx.direction === 'INFLOW' && tx.accountId === accountId) {
      signedDelta = tx.totalAmount;
    } else if (tx.direction === 'OUTFLOW' && tx.accountId === accountId) {
      signedDelta = negateAmount(tx.totalAmount);
    } else if (tx.direction === 'TRANSFER') {
      signedDelta =
        tx.toAccountId === accountId
          ? tx.totalAmount
          : negateAmount(tx.totalAmount);
    }

    enrichedAll.push({
      tx,
      signedDelta,
      balanceAfter: runningBalance,
    });

    runningBalance = subAmounts(runningBalance, signedDelta);
  }

  const filtered =
    filterType === 'ALL'
      ? enrichedAll
      : enrichedAll.filter((entry) => entry.tx.direction === filterType);

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  const pageSlice = filtered.slice(start, start + pageSize);

  const txIds = pageSlice.map((e) => e.tx.id!);
  const splits = txIds.length
    ? await db.transactionSplits.where('transactionId').anyOf(txIds).toArray()
    : [];

  const splitsByTx = new Map<number, TransactionSplit[]>();
  for (const s of splits) {
    const arr = splitsByTx.get(s.transactionId) ?? [];
    arr.push(s);
    splitsByTx.set(s.transactionId, arr);
  }

  const items: LedgerListItem[] = pageSlice.map(
    ({ tx, signedDelta, balanceAfter }) => {
      const txSplits = splitsByTx.get(tx.id!) ?? [];
      let primaryCategoryLabel = '';

      if (tx.direction === 'TRANSFER') {
        const otherId =
          tx.accountId === accountId ? tx.toAccountId : tx.accountId;
        const otherAcc = otherId ? accountMap.get(otherId) : undefined;
        primaryCategoryLabel = otherAcc ? otherAcc.name : 'Transfer';
      } else if (txSplits.length > 1) {
        primaryCategoryLabel = `Split (${txSplits.length})`;
      } else if (txSplits[0]?.categoryId) {
        const cat = categoryMap.get(txSplits[0].categoryId);
        if (cat) {
          const parent = cat.parentId ? categoryMap.get(cat.parentId) : undefined;
          primaryCategoryLabel = parent ? `${parent.name} › ${cat.name}` : cat.name;
        }
      }

      const otherAccId =
        tx.direction === 'TRANSFER'
          ? tx.accountId === accountId
            ? tx.toAccountId
            : tx.accountId
          : undefined;

      return {
        transaction: tx,
        splits: txSplits,
        signedDelta,
        balanceAfter,
        primaryCategoryLabel,
        counterpartyAccountName: otherAccId
          ? accountMap.get(otherAccId)?.name
          : undefined,
      };
    }
  );

  return {
    items,
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export interface SmartCategoryOption {
  category: Category;
  parentName?: string;
  displayLabel: string;
}

export async function getSmartCategories(): Promise<{
  recent: SmartCategoryOption[];
  mostUsed: SmartCategoryOption[];
  all: SmartCategoryOption[];
}> {
  const [activeCategories, splits, transactions] = await Promise.all([
    db.categories.where('isDeleted').equals(0).toArray(),
    db.transactionSplits.toArray(),
    db.transactions.toArray(),
  ]);

  const catMap = new Map(activeCategories.map((c) => [c.id!, c]));
  const txDateMap = new Map(transactions.map((t) => [t.id!, t.transactionDate]));

  const toOption = (cat: Category): SmartCategoryOption => {
    const parent = cat.parentId ? catMap.get(cat.parentId) : undefined;
    return {
      category: cat,
      parentName: parent?.name,
      displayLabel: parent ? `${parent.name} › ${cat.name}` : cat.name,
    };
  };

  const countByCat = new Map<number, number>();
  const lastUsedByCat = new Map<number, number>();

  for (const s of splits) {
    if (!s.categoryId || !catMap.has(s.categoryId)) continue;
    countByCat.set(s.categoryId, (countByCat.get(s.categoryId) ?? 0) + 1);
    const txDate = txDateMap.get(s.transactionId) ?? 0;
    if (txDate > (lastUsedByCat.get(s.categoryId) ?? 0)) {
      lastUsedByCat.set(s.categoryId, txDate);
    }
  }

  const recent = Array.from(lastUsedByCat.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id]) => toOption(catMap.get(id)!));

  const mostUsed = Array.from(countByCat.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id]) => toOption(catMap.get(id)!));

  const all = activeCategories
    .map(toOption)
    .sort((a, b) => a.displayLabel.localeCompare(b.displayLabel));

  return { recent, mostUsed, all };
}