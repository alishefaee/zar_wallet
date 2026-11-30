// src/db/types.ts
export interface UserSetting {
  key: string;
  value: string;
}

export type AccountType =
  | 'CASH'
  | 'BANK_CHECKING'
  | 'BANK_SAVINGS'
  | 'CREDIT_CARD'
  | 'NON_MONETARY';

export interface Account {
  id?: number;
  name: string;               // e.g., "Main Bank", "Cash", "Gold Coin"
  accountType: AccountType;
  currencyOrUnit: string;     // e.g., "USD", "EUR", "coin", "share", "gram"
  initialBalance: number;     // Integer minor units (money) OR decimal (non-monetary)
  cachedBalance: number;
  colorHex: string;
  iconName?: string;
  cardLastFour?: string;
  isArchived: number;         // 0 or 1
  createdAt: number;
}

export interface AssetLot {
  id?: number;
  accountId: number;
  purchaseTransactionId?: number;
  quantityBought: number;     // Decimal supported (e.g., 2, 0.5, 3.25)
  quantityRemaining: number;
  unitBuyPrice: number;       // Integer minor units in base currency
  exchangeRateUsed?: string;
  description?: string;       // Dealer, purity, or note
  purchasedAt: number;
}

// Unified categories — usable for both inflows (refunds/income) and outflows (expenses)
export interface Category {
  id?: number;
  parentId?: number | null;
  name: string;
  colorHex: string;
  iconName?: string;
  isSystemPredefined: number; // 0 or 1
  isDeleted: number;          // 0 or 1
}

export interface Tag {
  id?: number;
  name: string;
  colorHex: string;
}

export interface Contact {
  id?: number;
  name: string;               // Acts as Payee, Payer, Lender, or Borrower
  contactType: 'PERSON' | 'BANK' | 'MERCHANT';
  description?: string;
}

export type DebtContractType =
  | 'LENT'
  | 'BORROWED'
  | 'MORTGAGE'
  | 'BANK_LOAN'
  | 'BNPL';

export type DebtStatus = 'ACTIVE' | 'CLEARED' | 'FORGIVEN' | 'ARCHIVED';

export interface DebtContract {
  id?: number;
  contactId: number;
  title: string;              // e.g., "Loan to Mum (Car)", "Home Mortgage"
  contractType: DebtContractType;
  principalAmount: number;    // Integer minor units
  remainingAmount: number;    // Integer minor units; hits 0 -> CLEARED
  status: DebtStatus;
  nextDueDate?: number;
  description?: string;
  createdAt: number;
}

export interface DebtInstallment {
  id?: number;
  debtContractId: number;
  installmentNumber: number;
  dueDate: number;
  expectedAmount: number;     // Integer minor units
  paidAmount: number;         // Integer minor units
  status: 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';
  paymentTransactionId?: number;
}

export type TransactionDirection = 'INFLOW' | 'OUTFLOW' | 'TRANSFER';

export interface Transaction {
  id?: number;
  accountId: number;
  toAccountId?: number;
  direction: TransactionDirection;
  totalAmount: number;
  transactionDate: number;
  contactId?: number;
  tagIds: number[];
  description?: string;
  createdAt: number;
}

export type DebtRole = 'PRINCIPAL' | 'INTEREST';

export interface TransactionSplit {
  id?: number;
  transactionId: number;
  categoryId?: number;        // Optional for pure transfers or pure debt principal
  debtContractId?: number;
  debtRole?: DebtRole;        // Set when split applies to a debt principal or interest
  amount: number;             // Positive integer minor units; splits sum to totalAmount
  description?: string;       // Optional note for this specific split line
}