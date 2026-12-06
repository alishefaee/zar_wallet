// src/test/e2e/unifiedCategoryFlow.test.ts
import { describe, it, expect } from 'vitest';
import { db } from '@/core/db/database';
import { createTransaction } from '@/core/services/transactionService';
import { addAmounts, subAmounts } from '@/core/utils/money';
import { createAccount, createContact } from '../helpers';

describe('E2E: Unified categories & credit card transfers', () => {
  it('nets outflows and refunds under the same category and settles credit card transfers', async () => {
    const checking = await createAccount('Main Bank', 'BANK_CHECKING', 'USD', '5000'); // $5,000
    const card = await createAccount('Visa Card', 'CREDIT_CARD', 'USD', '0');
    const insurer = await createContact('Allianz Insurance', 'MERCHANT');
    const insuranceCat = await db.categories.add({
      name: 'Insurance',
      colorHex: '#06B6D4',
      isSystemPredefined: 1,
      isDeleted: 0,
    });

    // 1. Pay $2,000 on Credit Card, then receive $500 refund into Checking
    await createTransaction({
      transaction: {
        accountId: card,
        direction: 'OUTFLOW',
        transactionDate: Date.now(),
        contactId: insurer,
        tagIds: [],
        description: 'Annual policy',
      },
      splits: [{ amount: '2000', categoryId: insuranceCat }],
    });

    await createTransaction({
      transaction: {
        accountId: checking,
        direction: 'INFLOW',
        transactionDate: Date.now(),
        contactId: insurer,
        tagIds: [],
        description: 'Claim refund',
      },
      splits: [{ amount: '500', categoryId: insuranceCat }],
    });

    // 2. Pay off the $2,000 Credit Card balance from Checking
    await createTransaction({
      transaction: {
        accountId: checking,
        toAccountId: card,
        direction: 'TRANSFER',
        transactionDate: Date.now(),
        tagIds: [],
        description: 'Visa bill payoff',
      },
      splits: [{ amount: '2000' }],
    });

    // Verify account balances: Checking = 5000 + 500 - 2000 = $3,500; Card = $0
    expect((await db.accounts.get(checking))?.cachedBalance).toBe('3500');
    expect((await db.accounts.get(card))?.cachedBalance).toBe('0');

    // Verify unified Insurance category net cost = $1,500
    const splits = await db.transactionSplits
      .where('categoryId')
      .equals(insuranceCat)
      .toArray();

    let netSpend = '0';
    for (const s of splits) {
      const tx = await db.transactions.get(s.transactionId);
      netSpend =
        tx?.direction === 'OUTFLOW'
          ? addAmounts(netSpend, s.amount)
          : subAmounts(netSpend, s.amount);
    }
    expect(netSpend).toBe('1500');
  });
});