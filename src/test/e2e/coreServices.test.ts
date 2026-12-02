// src/test/e2e/coreServices.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { db, seedDatabase } from '../../db/database';
import {
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from '../../services/transactionService';
import {
  buyAssetLot,
  sellAssetLot,
  getAssetSummary,
} from '../../services/assetLotService';
import {
  createDebtContract,
  addDebtRecord,
  payDebtInstallment,
  getDebtContractDetails,
  getContactDebtSummary,
} from '../../services/debtService';

beforeEach(async () => {
  await seedDatabase();
});

describe('Core Services E2E', () => {
  it('transactionService: creates, updates, and deletes split transactions with exact rollbacks', async () => {
    const bankId = await db.accounts.add({
      name: 'Main Bank',
      accountType: 'BANK_CHECKING',
      currencyOrUnit: 'USD',
      initialBalance: 100000, // $1,000.00
      cachedBalance: 100000,
      colorHex: '#2563EB',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const cashId = await db.accounts.add({
      name: 'Cash',
      accountType: 'CASH',
      currencyOrUnit: 'USD',
      initialBalance: 50000, // $500.00
      cachedBalance: 50000,
      colorHex: '#10B981',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const foodCat = (await db.categories.where('name').equals('Food').first())!;

    // 1. Create $120 outflow from Main Bank
    const txId = await createTransaction({
      transaction: {
        accountId: bankId,
        direction: 'OUTFLOW',
        transactionDate: Date.now(),
        tagIds: [],
        description: 'Supermarket run',
      },
      splits: [
        { amount: 8000, categoryId: foodCat.id, description: 'Groceries' },
        { amount: 4000, categoryId: foodCat.id, description: 'Snacks' },
      ],
    });
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe(88000);

    // 2. Update: switch to Cash account and change total to $50
    await updateTransaction({
      transactionId: txId,
      transaction: {
        accountId: cashId,
        direction: 'OUTFLOW',
        transactionDate: Date.now(),
        tagIds: [],
        description: 'Edited to Cash',
      },
      splits: [{ amount: 5000, categoryId: foodCat.id }],
    });
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe(100000); // Restored
    expect((await db.accounts.get(cashId))?.cachedBalance).toBe(45000);  // -$50

    // 3. Delete: Cash balance restores to $500
    await deleteTransaction(txId);
    expect((await db.accounts.get(cashId))?.cachedBalance).toBe(50000);
    expect(await db.transactionSplits.where('transactionId').equals(txId).count()).toBe(0);
  });

  it('assetLotService: tracks multi-lot purchases and calculates FIFO realized gain/loss', async () => {
    const bankId = await db.accounts.add({
      name: 'Savings',
      accountType: 'BANK_SAVINGS',
      currencyOrUnit: 'USD',
      initialBalance: 2000000, // $20,000
      cachedBalance: 2000000,
      colorHex: '#0EA5E9',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const goldId = await db.accounts.add({
      name: 'Gold Coin',
      accountType: 'NON_MONETARY',
      currencyOrUnit: 'coin',
      initialBalance: 0,
      cachedBalance: 0,
      colorHex: '#EAB308',
      isArchived: 0,
      createdAt: Date.now(),
    });

    // Buy 2 coins @ $2,000, then 3 coins @ $2,500
    await buyAssetLot({
      assetAccountId: goldId,
      quantity: 2,
      unitBuyPrice: 200000,
      purchasedAt: 1700000000000,
      paymentAccountId: bankId,
    });
    await buyAssetLot({
      assetAccountId: goldId,
      quantity: 3,
      unitBuyPrice: 250000,
      purchasedAt: 1710000000000,
      paymentAccountId: bankId,
    });

    expect((await db.accounts.get(goldId))?.cachedBalance).toBe(5);
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe(850000); // $20k - $4k - $7.5k = $8.5k

    // Sell 3 coins @ $2,800 (FIFO: 2 from Lot 1 @ $2,000 + 1 from Lot 2 @ $2,500 = $6,500 cost)
    const sale = await sellAssetLot({
      assetAccountId: goldId,
      quantityToSell: 3,
      unitSellPrice: 280000,
      proceedsAccountId: bankId,
    });

    expect(sale.totalProceeds).toBe(840000);     // 3 * $2,800
    expect(sale.realizedCostBasis).toBe(650000); // $4,000 + $2,500
    expect(sale.realizedGainLoss).toBe(190000);  // +$1,900 profit

    const summary = await getAssetSummary(goldId);
    expect(summary.totalQuantity).toBe(2);
    expect(summary.weightedAverageUnitPrice).toBe(250000);
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe(1690000); // $8,500 + $8,400
  });

  it('debtService: handles child records inside a debt contract and installment payments', async () => {
    const bankId = await db.accounts.add({
      name: 'Checking',
      accountType: 'BANK_CHECKING',
      currencyOrUnit: 'USD',
      initialBalance: 500000, // $5,000
      cachedBalance: 500000,
      colorHex: '#2563EB',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const mumId = await db.contacts.add({ name: 'Mum', contactType: 'PERSON' });

    // 1. Lend $2,000 to Mum (disbursed from Checking) with 2 installments
    const { debtContractId } = await createDebtContract({
      contactId: mumId,
      title: 'Car Repair Loan',
      contractType: 'LENT',
      principalAmount: 200000,
      disburseAccountId: bankId,
      installmentPlan: { count: 2, firstDueDate: Date.now() + 86400000 },
    });

    expect((await db.accounts.get(bankId))?.cachedBalance).toBe(300000);

    // 2. Add another $500 principal inside the same debt record
    await addDebtRecord({
      debtContractId,
      action: 'ADD_PRINCIPAL',
      accountId: bankId,
      principalAmount: 50000,
      description: 'Extra tires cost',
    });

    // 3. Pay Installment #1 ($1,000 principal)
    const installments = await db.debtInstallments
      .where('debtContractId')
      .equals(debtContractId)
      .sortBy('installmentNumber');

    await payDebtInstallment({
      installmentId: installments[0].id!,
      accountId: bankId,
      principalPaid: 100000,
    });

    const details = await getDebtContractDetails(debtContractId);
    expect(details?.contract.principalAmount).toBe(250000);
    expect(details?.contract.remainingAmount).toBe(150000);
    expect(details?.totalPrincipalRepaid).toBe(100000);
    expect(details?.installments[0].status).toBe('PAID');

    const contactSummary = await getContactDebtSummary(mumId);
    expect(contactSummary.totalLentRemaining).toBe(150000);
    expect(contactSummary.netBalance).toBe(150000);
  });
});