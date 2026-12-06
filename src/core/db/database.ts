// src/db/database.ts
import Dexie, { type Table } from 'dexie';
import type {
  Account,
  AssetLot,
  Budget,
  Category,
  Contact,
  DebtContract,
  DebtInstallment,
  Reminder,
  SavingsGoal,
  Tag,
  Transaction,
  TransactionSplit,
  UserSetting,
} from './types';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TAGS,
  PREDEFINED_CATEGORIES,
} from './seedData';

export class ZarWalletDB extends Dexie {
  settings!: Table<UserSetting, string>;
  accounts!: Table<Account, number>;
  assetLots!: Table<AssetLot, number>;
  categories!: Table<Category, number>;
  tags!: Table<Tag, number>;
  contacts!: Table<Contact, number>;
  debtContracts!: Table<DebtContract, number>;
  debtInstallments!: Table<DebtInstallment, number>;
  transactions!: Table<Transaction, number>;
  transactionSplits!: Table<TransactionSplit, number>;
  budgets!: Table<Budget, number>;
  savingsGoals!: Table<SavingsGoal, number>;
  reminders!: Table<Reminder, number>;

  constructor() {
    super('ZarWalletDB');
    this.version(1).stores({
      settings: 'key',
      accounts: '++id, accountType, currencyOrUnit, isArchived',
      assetLots: '++id, accountId, purchasedAt, quantityRemaining',
      categories: '++id, parentId, name, isDeleted',
      tags: '++id, &name',
      contacts: '++id, name, contactType',
      debtContracts: '++id, contactId, contractType, status, nextDueDate',
      debtInstallments:
        '++id, debtContractId, installmentNumber, dueDate, status, paymentTransactionId',
      transactions:
        '++id, accountId, toAccountId, direction, transactionDate, contactId, *tagIds',
      transactionSplits:
        '++id, transactionId, categoryId, debtContractId, debtRole, amount',
      budgets: '++id, categoryId, period, isActive',
      savingsGoals: '++id, linkedAccountId, status, targetDate',
      reminders: '++id, dueDate, isCompleted, relatedDebtContractId',
    });
  }
}

export const db = new ZarWalletDB();

export async function seedDatabase(): Promise<void> {
  await db.transaction(
    'rw',
    [db.settings, db.tags, db.categories],
    async () => {
      if ((await db.settings.count()) === 0) {
        await db.settings.bulkPut(DEFAULT_SETTINGS);
      }

      if ((await db.tags.count()) === 0) {
        const personalTagId = await db.tags.add(DEFAULT_TAGS[0]);
        await db.tags.bulkAdd(DEFAULT_TAGS.slice(1));
        await db.settings.put({
          key: 'default_tag_id',
          value: String(personalTagId),
        });
      }

      if ((await db.categories.count()) === 0) {
        for (const parent of PREDEFINED_CATEGORIES) {
          const parentId = await db.categories.add({
            parentId: null,
            name: parent.name,
            colorHex: parent.colorHex,
            isSystemPredefined: 1,
            isDeleted: 0,
          });

          if (parent.subcategories?.length) {
            await db.categories.bulkAdd(
              parent.subcategories.map((subName) => ({
                parentId,
                name: subName,
                colorHex: parent.colorHex,
                isSystemPredefined: 1,
                isDeleted: 0,
              }))
            );
          }
        }
      }
    }
  );
}

export async function wipeLocalDatabase(): Promise<void> {
  db.close();
  await Dexie.delete('ZarWalletDB');
  await db.open();
  await seedDatabase();
}