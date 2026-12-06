// src/test/e2e/nonMonetaryAssets.test.ts
import { describe, it, expect } from 'vitest';
import { db } from '../../core/db/database';
import {
  buyAssetLot,
  getAssetPortfolioSummary,
} from '@/core/services/assetLotService';
import { createAccount } from '../helpers';

describe('E2E: Dynamic non-monetary asset lots', () => {
  it('tracks multiple purchase batches at different prices for a custom asset', async () => {
    const goldId = await createAccount('Gold Coin', 'NON_MONETARY', 'coin', '0');

    // Month 1: Buy 2 coins @ $2,100 each
    await buyAssetLot({
      assetAccountId: goldId,
      quantity: 2,
      unitBuyPrice: '2100',
      dealerOrNote: 'Bought at downtown dealer',
      purchasedAt: Date.UTC(2026, 0, 15),
    });

    // Month 4: Buy 3 more coins @ $2,400 each
    await buyAssetLot({
      assetAccountId: goldId,
      quantity: 3,
      unitBuyPrice: '2400',
      dealerOrNote: 'Second batch',
      purchasedAt: Date.UTC(2026, 3, 20),
    });

    const goldAccount = await db.accounts.get(goldId);
    const summary = await getAssetPortfolioSummary(goldId);

    expect(goldAccount?.cachedBalance).toBe('5');
    expect(summary.totalQuantity).toBe(5);
    expect(summary.activeLots).toHaveLength(2);
    expect(summary.activeLots[0].unitBuyPrice).toBe('2100');
    expect(summary.activeLots[1].unitBuyPrice).toBe('2400');

    // Weighted average cost: (2 * 2100 + 3 * 2400) / 5 = $2,280
    expect(summary.totalCostBasis).toBe('11400');
    expect(summary.weightedAverageUnitCost).toBe('2280');
  });
});