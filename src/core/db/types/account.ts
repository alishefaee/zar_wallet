// src/db/types/account.ts
import type { DecimalAmount, UnixTimestamp } from './common';

export type AccountType =
  | 'CASH'
  | 'BANK_CHECKING'
  | 'BANK_SAVINGS'
  | 'CREDIT_CARD'
  | 'NON_MONETARY';

export interface Account {
  id?: number;
  name: string;
  accountType: AccountType;
  currencyOrUnit: string;       // e.g., 'USD', 'IRR', 'coin', 'gram', 'share'
  initialBalance: DecimalAmount;
  cachedBalance: DecimalAmount;
  colorHex: string;
  iconName?: string;
  cardLastFour?: string;        // ASCII digits 0-9 only
  isArchived: number;           // 0 or 1
  createdAt: UnixTimestamp;
}

export interface AssetLot {
  id?: number;
  accountId: number;
  purchaseTransactionId?: number;
  quantityBought: number;
  quantityRemaining: number;
  unitBuyPrice: DecimalAmount;
  exchangeRateUsed?: string;
  dealerOrNote?: string;
  purchasedAt: UnixTimestamp;
}