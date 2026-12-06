// src/test/e2e/splitAndDebtFlow.test.ts
import { describe, it, expect } from 'vitest';
import { db } from '../../core/db/database';
import { createTransaction } from '@/core/services/transactionService';
import { createAccount, createContact, createDebt } from '../helpers';

describe('E2E: Split transactions & multi-debt lifecycle', () => {
  it('handles multiple debts for one contact, split wire clearance, and manual forgiveness', async () => {
    const bankA = await createAccount('Bank A', 'BANK_CHECKING', 'USD', '1000000'); // $10,000
    const cash = await createAccount('Cash Wallet', 'CASH', 'USD', '0');
    const mumId = await createContact('Mum', 'PERSON');

    const allowanceCat = await db.categories.add({
      name: 'Allowance', colorHex: '#10B981', isSystemPredefined: 0, isDeleted: 0,
    });
    const shoppingCat = await db.categories.add({
      name: 'Shopping', colorHex: '#3B82F6', isSystemPredefined: 0, isDeleted: 0,
    });

    // 1. Two separate active debts to Mum ($2,000 and $3,000)
    const debt1 = await createDebt(mumId, 'Mum Loan #1', 'LENT', '200000');
    const debt2 = await createDebt(mumId, 'Mum Loan #2', 'LENT', '300000');

    // 2. Mum pays $1,000 in Cash toward Debt #1
    await createTransaction({
      transaction: {
        accountId: cash, direction: 'INFLOW', transactionDate: Date.now(),
        contactId: mumId, tagIds: [], description: 'Cash installment',
      },
      splits: [{ amount: '100000', debtContractId: debt1, debtRole: 'PRINCIPAL' }],
    });

    // 3. Mum wires $4,000 to Bank A: $1,000 clears Debt #1, $1,000 allowance, $2,000 product
    const wireId = await createTransaction({
      transaction: {
        accountId: bankA, direction: 'INFLOW', transactionDate: Date.now(),
        contactId: mumId, tagIds: [], description: 'Wire from Mum',
      },
      splits: [
        { amount: '100000', debtContractId: debt1, debtRole: 'PRINCIPAL', description: 'Final payoff' },
        { amount: '100000', categoryId: allowanceCat, description: 'Monthly allowance' },
        { amount: '200000', categoryId: shoppingCat, description: 'Money to buy product' },
      ],
    });

    // Verify derived header total & separate bank math
    expect((await db.transactions.get(wireId))?.totalAmount).toBe('400000');
    expect((await db.accounts.get(bankA))?.cachedBalance).toBe('1400000'); // $14,000
    expect((await db.accounts.get(cash))?.cachedBalance).toBe('100000');   // $1,000

    // Verify Debt #1 auto-cleared while Debt #2 stays active
    expect((await db.debtContracts.get(debt1))?.status).toBe('CLEARED');
    expect((await db.debtContracts.get(debt2))?.remainingAmount).toBe('300000');

    // 4. Forgive/archive Debt #2 manually — bank balances stay untouched
    await db.debtContracts.update(debt2, { status: 'FORGIVEN' });
    expect((await db.debtContracts.get(debt2))?.status).toBe('FORGIVEN');
    expect((await db.accounts.get(bankA))?.cachedBalance).toBe('1400000');
  });
});