// src/services/assetLotService.ts
import { db } from '../db/database';
import type { AssetLot } from '../db/types';

function roundQty(value: number): number {
  return Number(value.toFixed(8));
}

export interface BuyAssetLotParams {
  assetAccountId: number;
  quantity: number;              // Decimal supported (e.g., 2, 0.5, 3.25)
  unitBuyPrice: number;          // Integer minor units in base currency
  purchasedAt?: number;          // Unix epoch (ms)
  exchangeRateUsed?: string;
  dealerOrNote?: string;         // Free-text (Persian digits allowed)
  // Optional: deduct total purchase cost from a fiat account
  paymentAccountId?: number;
  categoryId?: number;
  contactId?: number;
  tagIds?: number[];
}

export interface SellAssetLotParams {
  assetAccountId: number;
  quantityToSell: number;
  unitSellPrice: number;         // Integer minor units in base currency
  soldAt?: number;               // Unix epoch (ms)
  specificLotId?: number;        // If omitted, deducts FIFO (oldest lots first)
  description?: string;
  // Optional: credit sale proceeds into a fiat account
  proceedsAccountId?: number;
  categoryId?: number;
  contactId?: number;
  tagIds?: number[];
}

export interface SellAssetResult {
  totalProceeds: number;         // Minor units
  realizedCostBasis: number;     // Minor units
  realizedGainLoss: number;      // Minor units (proceeds - costBasis)
  affectedLotIds: number[];
  proceedsTransactionId?: number;
}

export async function buyAssetLot(
  params: BuyAssetLotParams
): Promise<{ lotId: number; purchaseTransactionId?: number }> {
  const {
    assetAccountId,
    quantity,
    unitBuyPrice,
    purchasedAt = Date.now(),
    exchangeRateUsed,
    dealerOrNote,
    paymentAccountId,
    categoryId,
    contactId,
    tagIds = [],
  } = params;

  if (quantity <= 0) {
    throw new Error('Purchase quantity must be greater than zero.');
  }
  if (!Number.isInteger(unitBuyPrice) || unitBuyPrice < 0) {
    throw new Error('unitBuyPrice must be a non-negative integer (minor units).');
  }

  return db.transaction(
    'rw',
    [db.accounts, db.assetLots, db.transactions, db.transactionSplits],
    async () => {
      const assetAccount = await db.accounts.get(assetAccountId);
      if (!assetAccount || assetAccount.accountType !== 'NON_MONETARY') {
        throw new Error('Target account must be an existing NON_MONETARY account.');
      }

      let purchaseTransactionId: number | undefined;
      const totalCost = Math.round(quantity * unitBuyPrice);

      if (paymentAccountId && totalCost > 0) {
        const payAcc = await db.accounts.get(paymentAccountId);
        if (!payAcc || payAcc.accountType === 'NON_MONETARY') {
          throw new Error('Payment account must be a monetary account.');
        }

        purchaseTransactionId = await db.transactions.add({
          accountId: paymentAccountId,
          direction: 'OUTFLOW',
          totalAmount: totalCost,
          transactionDate: purchasedAt,
          contactId,
          tagIds,
          description: dealerOrNote ?? `Bought ${quantity} ${assetAccount.currencyOrUnit} (${assetAccount.name})`,
          createdAt: Date.now(),
        });

        await db.transactionSplits.add({
          transactionId: purchaseTransactionId,
          amount: totalCost,
          categoryId,
          description: dealerOrNote,
        });

        await db.accounts.where('id').equals(paymentAccountId).modify((acc) => {
          acc.cachedBalance -= totalCost;
        });
      }

      const lotId = await db.assetLots.add({
        accountId: assetAccountId,
        purchaseTransactionId,
        quantityBought: roundQty(quantity),
        quantityRemaining: roundQty(quantity),
        unitBuyPrice,
        exchangeRateUsed,
        dealerOrNote,
        purchasedAt,
      });

      await db.accounts.where('id').equals(assetAccountId).modify((acc) => {
        acc.cachedBalance = roundQty(acc.cachedBalance + quantity);
      });

      return { lotId, purchaseTransactionId };
    }
  );
}

export async function sellAssetLot(
  params: SellAssetLotParams
): Promise<SellAssetResult> {
  const {
    assetAccountId,
    quantityToSell,
    unitSellPrice,
    soldAt = Date.now(),
    specificLotId,
    description,
    proceedsAccountId,
    categoryId,
    contactId,
    tagIds = [],
  } = params;

  if (quantityToSell <= 0) {
    throw new Error('Sale quantity must be greater than zero.');
  }
  if (!Number.isInteger(unitSellPrice) || unitSellPrice < 0) {
    throw new Error('unitSellPrice must be a non-negative integer (minor units).');
  }

  return db.transaction(
    'rw',
    [db.accounts, db.assetLots, db.transactions, db.transactionSplits],
    async () => {
      const assetAccount = await db.accounts.get(assetAccountId);
      if (!assetAccount || assetAccount.accountType !== 'NON_MONETARY') {
        throw new Error('Target account must be an existing NON_MONETARY account.');
      }

      let candidateLots: AssetLot[];
      if (specificLotId !== undefined) {
        const lot = await db.assetLots.get(specificLotId);
        if (!lot || lot.accountId !== assetAccountId) {
          throw new Error('Selected asset lot does not belong to this account.');
        }
        candidateLots = [lot];
      } else {
        candidateLots = (
          await db.assetLots
            .where('accountId')
            .equals(assetAccountId)
            .sortBy('purchasedAt')
        ).filter((l) => l.quantityRemaining > 0);
      }

      const totalAvailable = roundQty(
        candidateLots.reduce((sum, l) => sum + l.quantityRemaining, 0)
      );
      if (totalAvailable < roundQty(quantityToSell)) {
        throw new Error(
          `Insufficient asset quantity: requested ${quantityToSell}, available ${totalAvailable}.`
        );
      }

      let remainingToDeduct = roundQty(quantityToSell);
      let realizedCostBasis = 0;
      const affectedLotIds: number[] = [];

      for (const lot of candidateLots) {
        if (remainingToDeduct <= 0) break;
        const deduct = Math.min(lot.quantityRemaining, remainingToDeduct);
        const nextRemaining = roundQty(lot.quantityRemaining - deduct);

        await db.assetLots.update(lot.id!, {
          quantityRemaining: nextRemaining,
        });

        realizedCostBasis += Math.round(deduct * lot.unitBuyPrice);
        remainingToDeduct = roundQty(remainingToDeduct - deduct);
        affectedLotIds.push(lot.id!);
      }

      await db.accounts.where('id').equals(assetAccountId).modify((acc) => {
        acc.cachedBalance = roundQty(acc.cachedBalance - quantityToSell);
      });

      const totalProceeds = Math.round(quantityToSell * unitSellPrice);
      let proceedsTransactionId: number | undefined;

      if (proceedsAccountId && totalProceeds > 0) {
        const destAcc = await db.accounts.get(proceedsAccountId);
        if (!destAcc || destAcc.accountType === 'NON_MONETARY') {
          throw new Error('Proceeds account must be a monetary account.');
        }

        proceedsTransactionId = await db.transactions.add({
          accountId: proceedsAccountId,
          direction: 'INFLOW',
          totalAmount: totalProceeds,
          transactionDate: soldAt,
          contactId,
          tagIds,
          description:
            description ??
            `Sold ${quantityToSell} ${assetAccount.currencyOrUnit} (${assetAccount.name})`,
          createdAt: Date.now(),
        });

        await db.transactionSplits.add({
          transactionId: proceedsTransactionId,
          amount: totalProceeds,
          categoryId,
          description,
        });

        await db.accounts.where('id').equals(proceedsAccountId).modify((acc) => {
          acc.cachedBalance += totalProceeds;
        });
      }

      return {
        totalProceeds,
        realizedCostBasis,
        realizedGainLoss: totalProceeds - realizedCostBasis,
        affectedLotIds,
        proceedsTransactionId,
      };
    }
  );
}

export async function getAssetSummary(assetAccountId: number): Promise<{
  totalQuantity: number;
  totalCostBasis: number;
  weightedAverageUnitPrice: number;
  activeLots: AssetLot[];
}> {
  const lots = (
    await db.assetLots
      .where('accountId')
      .equals(assetAccountId)
      .sortBy('purchasedAt')
  ).filter((l) => l.quantityRemaining > 0);

  const totalQuantity = roundQty(
    lots.reduce((sum, l) => sum + l.quantityRemaining, 0)
  );
  const totalCostBasis = Math.round(
    lots.reduce((sum, l) => sum + l.quantityRemaining * l.unitBuyPrice, 0)
  );

  return {
    totalQuantity,
    totalCostBasis,
    weightedAverageUnitPrice:
      totalQuantity > 0 ? Math.round(totalCostBasis / totalQuantity) : 0,
    activeLots: lots,
  };
}