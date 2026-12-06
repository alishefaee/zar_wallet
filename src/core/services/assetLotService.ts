// src/services/assetLotService.ts
import Big from 'big.js';
import { db } from '@/core/db/database';
import type { AssetLot, DecimalAmount } from '@/core/db/types';
import {
  addAmounts,
  isPositiveAmount,
  maxZero,
  normalizeAmountString,
  subAmounts,
} from '@/core/utils/money';

export interface BuyAssetLotInput {
  assetAccountId: number;
  quantity: number;
  unitBuyPrice: DecimalAmount;
  purchasedAt?: number;
  exchangeRateUsed?: string;
  dealerOrNote?: string;
  /** Optional: monetary account used to pay for this asset purchase */
  paymentAccountId?: number;
  categoryId?: number;
  contactId?: number;
  tagIds?: number[];
}

export interface SellAssetLotInput {
  assetAccountId: number;
  quantityToSell: number;
  unitSellPrice: DecimalAmount;
  soldAt?: number;
  /** Optional: specific lot to deduct from; defaults to FIFO (oldest lots first) */
  specificLotId?: number;
  /** Optional: monetary account receiving the sale proceeds */
  depositAccountId?: number;
  categoryId?: number;
  contactId?: number;
  tagIds?: number[];
  description?: string;
}

export interface AssetPortfolioSummary {
  totalQuantity: number;
  totalCostBasis: DecimalAmount;
  weightedAverageUnitCost: DecimalAmount;
  activeLots: AssetLot[];
}

export async function buyAssetLot(input: BuyAssetLotInput): Promise<number> {
  const {
    assetAccountId,
    quantity,
    purchasedAt = Date.now(),
    exchangeRateUsed,
    dealerOrNote,
    paymentAccountId,
    categoryId,
    contactId,
    tagIds = [],
  } = input;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('Asset quantity must be greater than zero.');
  }

  const normalizedUnitPrice = normalizeAmountString(input.unitBuyPrice);
  if (!isPositiveAmount(normalizedUnitPrice)) {
    throw new Error('Unit buy price must be greater than zero.');
  }

  const totalCost: DecimalAmount = new Big(normalizedUnitPrice)
    .times(quantity)
    .toFixed();

  return db.transaction(
    'rw',
    [db.accounts, db.assetLots, db.transactions, db.transactionSplits],
    async () => {
      const assetAccount = await db.accounts.get(assetAccountId);
      if (!assetAccount || assetAccount.accountType !== 'NON_MONETARY') {
        throw new Error('Target account must be a valid NON_MONETARY account.');
      }

      let purchaseTransactionId: number | undefined;

      if (paymentAccountId) {
        const txId = await db.transactions.add({
          accountId: paymentAccountId,
          direction: 'OUTFLOW',
          totalAmount: totalCost,
          transactionDate: purchasedAt,
          contactId,
          tagIds,
          description:
            dealerOrNote ??
            `Bought ${quantity} ${assetAccount.currencyOrUnit} of ${assetAccount.name}`,
          createdAt: Date.now(),
        });

        await db.transactionSplits.add({
          transactionId: txId,
          amount: totalCost,
          categoryId,
        });

        await db.accounts
          .where('id')
          .equals(paymentAccountId)
          .modify((acc) => {
            acc.cachedBalance = subAmounts(acc.cachedBalance, totalCost);
          });

        purchaseTransactionId = txId;
      }

      const lotId = await db.assetLots.add({
        accountId: assetAccountId,
        purchaseTransactionId,
        quantityBought: quantity,
        quantityRemaining: quantity,
        unitBuyPrice: normalizedUnitPrice,
        exchangeRateUsed,
        dealerOrNote,
        purchasedAt,
      });

      await db.accounts
        .where('id')
        .equals(assetAccountId)
        .modify((acc) => {
          acc.cachedBalance = addAmounts(acc.cachedBalance, String(quantity));
        });

      return lotId;
    }
  );
}

export async function sellAssetLots(input: SellAssetLotInput): Promise<{
  totalProceeds: DecimalAmount;
  realizedCostBasis: DecimalAmount;
  realizedProfitLoss: DecimalAmount;
}> {
  const {
    assetAccountId,
    quantityToSell,
    soldAt = Date.now(),
    specificLotId,
    depositAccountId,
    categoryId,
    contactId,
    tagIds = [],
    description,
  } = input;

  if (!Number.isFinite(quantityToSell) || quantityToSell <= 0) {
    throw new Error('Quantity to sell must be greater than zero.');
  }

  const normalizedSellPrice = normalizeAmountString(input.unitSellPrice);
  if (!isPositiveAmount(normalizedSellPrice)) {
    throw new Error('Unit sell price must be greater than zero.');
  }

  const totalProceeds: DecimalAmount = new Big(normalizedSellPrice)
    .times(quantityToSell)
    .toFixed();

  return db.transaction(
    'rw',
    [db.accounts, db.assetLots, db.transactions, db.transactionSplits],
    async () => {
      const assetAccount = await db.accounts.get(assetAccountId);
      if (!assetAccount || assetAccount.accountType !== 'NON_MONETARY') {
        throw new Error('Target account must be a valid NON_MONETARY account.');
      }

      let candidateLots: AssetLot[];
      if (specificLotId) {
        const lot = await db.assetLots.get(specificLotId);
        if (!lot || lot.accountId !== assetAccountId) {
          throw new Error('Selected asset lot not found.');
        }
        candidateLots = [lot];
      } else {
        candidateLots = await db.assetLots
          .where('accountId')
          .equals(assetAccountId)
          .filter((l) => l.quantityRemaining > 0)
          .sortBy('purchasedAt'); // FIFO
      }

      const availableQty = candidateLots.reduce(
        (sum, lot) => new Big(sum).plus(lot.quantityRemaining).toNumber(),
        0
      );

      if (new Big(availableQty).lt(quantityToSell)) {
        throw new Error(
          `Insufficient asset quantity. Available: ${availableQty}, requested: ${quantityToSell}.`
        );
      }

      let remainingToDeduct = new Big(quantityToSell);
      let costBasis = new Big(0);

      for (const lot of candidateLots) {
        if (remainingToDeduct.lte(0)) break;

        const lotRem = new Big(lot.quantityRemaining);
        const take = lotRem.lt(remainingToDeduct) ? lotRem : remainingToDeduct;

        costBasis = costBasis.plus(take.times(lot.unitBuyPrice));
        const nextLotRem = lotRem.minus(take).toNumber();

        await db.assetLots.update(lot.id!, {
          quantityRemaining: nextLotRem,
        });

        remainingToDeduct = remainingToDeduct.minus(take);
      }

      await db.accounts
        .where('id')
        .equals(assetAccountId)
        .modify((acc) => {
          acc.cachedBalance = maxZero(
            subAmounts(acc.cachedBalance, String(quantityToSell))
          );
        });

      if (depositAccountId) {
        const txId = await db.transactions.add({
          accountId: depositAccountId,
          direction: 'INFLOW',
          totalAmount: totalProceeds,
          transactionDate: soldAt,
          contactId,
          tagIds,
          description:
            description ??
            `Sold ${quantityToSell} ${assetAccount.currencyOrUnit} of ${assetAccount.name}`,
          createdAt: Date.now(),
        });

        await db.transactionSplits.add({
          transactionId: txId,
          amount: totalProceeds,
          categoryId,
        });

        await db.accounts
          .where('id')
          .equals(depositAccountId)
          .modify((acc) => {
            acc.cachedBalance = addAmounts(acc.cachedBalance, totalProceeds);
          });
      }

      const realizedCostBasis = costBasis.toFixed();
      const realizedProfitLoss = subAmounts(totalProceeds, realizedCostBasis);

      return {
        totalProceeds,
        realizedCostBasis,
        realizedProfitLoss,
      };
    }
  );
}

export async function getAssetPortfolioSummary(
  assetAccountId: number
): Promise<AssetPortfolioSummary> {
  const activeLots = await db.assetLots
    .where('accountId')
    .equals(assetAccountId)
    .filter((l) => l.quantityRemaining > 0)
    .sortBy('purchasedAt');

  let totalQty = new Big(0);
  let totalCost = new Big(0);

  for (const lot of activeLots) {
    const qty = new Big(lot.quantityRemaining);
    totalQty = totalQty.plus(qty);
    totalCost = totalCost.plus(qty.times(lot.unitBuyPrice));
  }

  return {
    totalQuantity: totalQty.toNumber(),
    totalCostBasis: totalCost.toFixed(),
    weightedAverageUnitCost: totalQty.gt(0)
      ? totalCost.div(totalQty).toFixed()
      : '0',
    activeLots,
  };
}