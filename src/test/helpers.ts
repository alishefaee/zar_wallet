// src/test/helpers.ts
import { db } from '../core/db/database';
import type {
  AccountType,
  DebtContractType,
  DecimalAmount,
} from '../core/db/types';

export async function createAccount(
  name: string,
  accountType: AccountType,
  currencyOrUnit = 'USD',
  initialBalance: DecimalAmount = '0'
): Promise<number> {
  return db.accounts.add({
    name,
    accountType,
    currencyOrUnit,
    initialBalance,
    cachedBalance: initialBalance,
    colorHex: '#0F172A',
    isArchived: 0,
    createdAt: Date.now(),
  });
}

export async function createContact(
  name: string,
  contactType: 'PERSON' | 'BANK' | 'MERCHANT' = 'PERSON'
) {
  return db.contacts.add({ name, contactType });
}

export async function createDebt(
  contactId: number,
  title: string,
  contractType: DebtContractType,
  principalAmount: DecimalAmount
) {
  return db.debtContracts.add({
    contactId,
    title,
    contractType,
    principalAmount,
    remainingAmount: principalAmount,
    status: 'ACTIVE',
    createdAt: Date.now(),
  });
}