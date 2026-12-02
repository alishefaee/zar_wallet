// src/test/e2e/nonMonetaryAssets.test.ts
import { describe, it, expect } from 'vitest';
import { db } from '../../db/database';
import { createAccount } from '../helpers';

describe('E2E: Dynamic non-monetary asset lots', () => {
  it('tracks multiple purchase batches at different prices for a custom asset', async () => {
    const goldId = await createAccount('Gold Coin', 'NON_MONETARY', 'coin', 0);

    // Month 1: Buy 2 coins @ $2,100 each
    await db.transaction('rw', [db.accounts, db.assetLots], async () => {
      await db.assetLots.add({
        accountId: goldId,
        quantityBought: 2,
        quantityRemaining: 2,
        unitBuyPrice: 210000,
        description: 'Bought at downtown dealer',
        purchasedAt: Date.UTC(2026, 0, 15),
      });
      await db.accounts.where('id').equals(goldId).modify((a) => {
        a.cachedBalance += 2;
      });
    });

    // Month 4: Buy 3 more coins @ $2,400 each
    await db.transaction('rw', [db.accounts, db.assetLots], async () => {
      await db.assetLots.add({
        accountId: goldId,
        quantityBought: 3,
        quantityRemaining: 3,
        unitBuyPrice: 240000,
        description: 'Second batch',
        purchasedAt: Date.UTC(2026, 3, 20),
      });
      await db.accounts.where('id').equals(goldId).modify((a) => {
        a.cachedBalance += 3;
      });
    });

    const goldAccount = await db.accounts.get(goldId);
    const lots = await db.assetLots.where('accountId').equals(goldId).sortBy('purchasedAt');

    expect(goldAccount?.cachedBalance).toBe(5);
    expect(lots).toHaveLength(2);
    expect(lots[0].unitBuyPrice).toBe(210000);
    expect(lots[1].unitBuyPrice).toBe(240000);

    // Weighted average cost: (2 * 2100 + 3 * 2400) / 5 = $2,280
    const totalCost = lots.reduce((sum, l) => sum + l.quantityRemaining * l.unitBuyPrice, 0);
    const totalQty = lots.reduce((sum, l) => sum + l.quantityRemaining, 0);
    expect(totalCost / totalQty).toBe(228000);
  });
});