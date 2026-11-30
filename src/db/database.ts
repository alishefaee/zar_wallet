// src/db/database.ts
import Dexie, { type Table } from "dexie";
import type {
    Account,
    AssetLot,
    Category,
    Contact,
    DebtContract,
    DebtInstallment,
    Tag,
    Transaction,
    TransactionSplit,
    UserSetting,
} from "./types";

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

    constructor() {
        super("ZarWalletDB");
        this.version(1).stores({
            settings: "key",
            accounts: "++id, accountType, currencyOrUnit, isArchived",
            assetLots: "++id, accountId, purchasedAt, quantityRemaining",
            categories: "++id, parentId, isDeleted",
            tags: "++id, &name",
            contacts: "++id, name, contactType",
            debtContracts: "++id, contactId, contractType, status, nextDueDate",
            debtInstallments:
                "++id, debtContractId, installmentNumber, dueDate, status, paymentTransactionId",
            transactions:
                "++id, accountId, toAccountId, direction, transactionDate, contactId, *tagIds",
            transactionSplits:
                "++id, transactionId, categoryId, debtContractId, debtRole, amount",
        });
    }
}

export const db = new ZarWalletDB();

export async function seedInitialData(): Promise<void> {
    const categoryCount = await db.categories.count();
    if (categoryCount > 0) return;

    await db.transaction(
        "rw",
        [db.settings, db.categories, db.tags],
        async () => {
            await db.settings.bulkPut([
                { key: "base_currency", value: "USD" },
                { key: "number_format", value: "1,234.56" },
                { key: "date_format", value: "YYYY-MM-DD" },
                { key: "tags_enabled", value: "true" },
            ]);

            await db.tags.bulkAdd([
                { name: "Personal", colorHex: "#6366F1" },
                { name: "Work", colorHex: "#0EA5E9" },
                { name: "Home", colorHex: "#10B981" },
                { name: "Friends", colorHex: "#F59E0B" },
            ]);

            await db.categories.bulkAdd([
                {
                    name: "Food & Dining",
                    colorHex: "#EF4444",
                    isSystemPredefined: 1,
                    isDeleted: 0,
                },
                {
                    name: "Transport",
                    colorHex: "#3B82F6",
                    isSystemPredefined: 1,
                    isDeleted: 0,
                },
                {
                    name: "Insurance",
                    colorHex: "#06B6D4",
                    isSystemPredefined: 1,
                    isDeleted: 0,
                },
                {
                    name: "Utilities & Bills",
                    colorHex: "#8B5CF6",
                    isSystemPredefined: 1,
                    isDeleted: 0,
                },
                {
                    name: "Salary & Income",
                    colorHex: "#10B981",
                    isSystemPredefined: 1,
                    isDeleted: 0,
                },
                {
                    name: "Bank Interest & Fees",
                    colorHex: "#F97316",
                    isSystemPredefined: 1,
                    isDeleted: 0,
                },
            ]);
        },
    );
}

// Used for the Security Code "Forgot Code -> Wipe & Reset" protocol
export async function wipeLocalDatabase(): Promise<void> {
    await db.delete();
    await db.open();
    await seedInitialData();
}
