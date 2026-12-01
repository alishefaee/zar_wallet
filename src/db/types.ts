// src/db/types.ts

export type AppLanguage = 'en' | 'fa';
export type CalendarType = 'gregorian' | 'jalali';

export type SettingKey =
  | 'language'
  | 'calendar_type'
  | 'base_currency'
  | 'number_format'
  | 'date_format'
  | 'tags_enabled'
  | 'default_tag_id';

export interface UserSetting {
  key: SettingKey | string;
  value: string;
}

export type AccountType =
  | 'CASH'
  | 'BANK_CHECKING'
  | 'BANK_SAVINGS'
  | 'CREDIT_CARD'
  | 'NON_MONETARY'; // Gold coins, metals, shares, foreign currency lots

export interface Account {
  id?: number;
  name: string;
  accountType: AccountType;
  currencyOrUnit: string; // e.g., 'USD', 'IRR', 'coin', 'gram', 'share'
  initialBalance: number; // Minor units (fiat) or scaled units (non-monetary)
  cachedBalance: number;
  colorHex: string;
  iconName?: string;
  cardLastFour?: string; // ASCII digits 0-9 only
  isArchived: number; // 0 or 1
  createdAt: number; // Unix epoch (ms)
}

export interface AssetLot {
  id?: number;
  accountId: number;
  purchaseTransactionId?: number;
  quantityBought: number;
  quantityRemaining: number;
  unitBuyPrice: number; // Minor units in base currency
  exchangeRateUsed?: string;
  dealerOrNote?: string;
  purchasedAt: number; // Unix epoch (ms)
}

export interface Category {
  id?: number;
  parentId?: number | null; // null/undefined = Main Category, number = Subcategory
  name: string; // English / default display name
  nameFa?: string; // Optional Persian label for predefined or bilingual categories
  colorHex: string;
  iconName?: string;
  isSystemPredefined: number; // 0 or 1
  isDeleted: number; // 0 or 1 (soft delete)
}

export interface Tag {
  id?: number;
  name: string;
  nameFa?: string;
  colorHex: string;
}

export type ContactType = 'PERSON' | 'BANK' | 'MERCHANT';

export interface Contact {
  id?: number;
  name: string;
  contactType: ContactType;
  notes?: string;
}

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
  principalAmount: number; // Minor units
  remainingAmount: number; // Minor units
  status: DebtContractStatus;
  nextDueDate?: number; // Unix epoch (ms)
  notes?: string;
  createdAt: number;
}

export type InstallmentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';

export interface DebtInstallment {
  id?: number;
  debtContractId: number;
  installmentNumber: number;
  dueDate: number; // Unix epoch (ms)
  expectedAmount: number; // Minor units
  paidAmount: number; // Minor units
  status: InstallmentStatus;
  paymentTransactionId?: number;
}

export type TransactionDirection = 'INFLOW' | 'OUTFLOW' | 'TRANSFER';

export interface Transaction {
  id?: number;
  accountId: number;
  toAccountId?: number; // Populated when direction === 'TRANSFER'
  direction: TransactionDirection;
  totalAmount: number; // Minor units; derived from sum of TransactionSplits
  transactionDate: number; // Unix epoch (ms)
  contactId?: number;
  tagIds: number[]; // MultiEntry indexed in Dexie
  description?: string; // Free-text (Persian digits allowed)
  createdAt: number;
}

export type DebtRole = 'PRINCIPAL' | 'INTEREST';

export interface TransactionSplit {
  id?: number;
  transactionId: number;
  amount: number; // Minor units
  categoryId?: number; // Optional when split is pure debt principal
  debtContractId?: number; // Isolated on splits for multi-debt / mixed wires
  debtRole?: DebtRole;
  description?: string; // Free-text (Persian digits allowed)
}

export type BudgetPeriod = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface Budget {
  id?: number;
  categoryId: number;
  amountLimit: number; // Minor units
  period: BudgetPeriod;
  isActive: number; // 0 or 1
  createdAt: number;
}

export type SavingsGoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface SavingsGoal {
  id?: number;
  name: string;
  targetAmount: number; // Minor units
  currentAmount: number; // Minor units
  linkedAccountId?: number;
  targetDate?: number; // Unix epoch (ms)
  colorHex: string;
  status: SavingsGoalStatus;
  createdAt: number;
}

export type ReminderRecurrence = 'NONE' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface Reminder {
  id?: number;
  title: string;
  amount?: number; // Optional expected amount in minor units
  dueDate: number; // Unix epoch (ms)
  recurrence: ReminderRecurrence;
  relatedDebtContractId?: number;
  relatedCategoryId?: number;
  isCompleted: number; // 0 or 1
  notes?: string; // Free-text (Persian digits allowed)
  createdAt: number;
}