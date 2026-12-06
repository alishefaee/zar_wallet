// src/test/e2e/coreServices.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { db, seedDatabase } from '../../core/db/database';
import {
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from '@/core/services/transactionService';
import {
  buyAssetLot,
  sellAssetLots,
  getAssetPortfolioSummary,
} from '@/core/services/assetLotService';
import {
  createDebtContract,
  recordDebtRepayment,
  updateDebtStatus,
} from '@/core/services/debtService';

beforeEach(async () => {
  await seedDatabase();
});

describe('Core Services E2E', () => {
  it('transactionService: creates, updates, and deletes split transactions with exact rollbacks', async () => {
    const bankId = await db.accounts.add({
      name: 'Main Bank',
      accountType: 'BANK_CHECKING',
      currencyOrUnit: 'USD',
      initialBalance: '1000',
      cachedBalance: '1000',
      colorHex: '#2563EB',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const cashId = await db.accounts.add({
      name: 'Cash',
      accountType: 'CASH',
      currencyOrUnit: 'USD',
      initialBalance: '500',
      cachedBalance: '500',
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
        { amount: '80', categoryId: foodCat.id, description: 'Groceries' },
        { amount: '40', categoryId: foodCat.id, description: 'Snacks' },
      ],
    });
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe('880');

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
      splits: [{ amount: '50', categoryId: foodCat.id }],
    });
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe('1000'); // Restored
    expect((await db.accounts.get(cashId))?.cachedBalance).toBe('450');  // -$50

    // 3. Delete: Cash balance restores to $500
    await deleteTransaction(txId);
    expect((await db.accounts.get(cashId))?.cachedBalance).toBe('500');
    expect(
      await db.transactionSplits.where('transactionId').equals(txId).count()
    ).toBe(0);
  });

  it('assetLotService: tracks multi-lot purchases and calculates FIFO realized gain/loss', async () => {
    const bankId = await db.accounts.add({
      name: 'Savings',
      accountType: 'BANK_SAVINGS',
      currencyOrUnit: 'USD',
      initialBalance: '20000',
      cachedBalance: '20000',
      colorHex: '#0EA5E9',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const goldId = await db.accounts.add({
      name: 'Gold Coin',
      accountType: 'NON_MONETARY',
      currencyOrUnit: 'coin',
      initialBalance: '0',
      cachedBalance: '0',
      colorHex: '#EAB308',
      isArchived: 0,
      createdAt: Date.now(),
    });

    // Buy 2 coins @ $2,000, then 3 coins @ $2,500
    await buyAssetLot({
      assetAccountId: goldId,
      quantity: 2,
      unitBuyPrice: '2000',
      purchasedAt: 1700000000000,
      paymentAccountId: bankId,
    });
    await buyAssetLot({
      assetAccountId: goldId,
      quantity: 3,
      unitBuyPrice: '2500',
      purchasedAt: 1710000000000,
      paymentAccountId: bankId,
    });

    expect((await db.accounts.get(goldId))?.cachedBalance).toBe('5');
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe('8500'); // $20k - $4k - $7.5k

    // Sell 3 coins @ $2,800 (FIFO: 2 from Lot 1 @ $2,000 + 1 from Lot 2 @ $2,500 = $6,500 cost)
    const sale = await sellAssetLots({
      assetAccountId: goldId,
      quantityToSell: 3,
      unitSellPrice: '2800',
      depositAccountId: bankId,
    });

    expect(sale.totalProceeds).toBe('8400');     // 3 * $2,800
    expect(sale.realizedCostBasis).toBe('6500'); // $4,000 + $2,500
    expect(sale.realizedProfitLoss).toBe('1900'); // +$1,900 profit

    const summary = await getAssetPortfolioSummary(goldId);
    expect(summary.totalQuantity).toBe(2);
    expect(summary.weightedAverageUnitCost).toBe('2500');
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe('16900'); // $8,500 + $8,400
  });

  it('debtService: creates installment schedules, records repayments, and updates status', async () => {
    const bankId = await db.accounts.add({
      name: 'Checking',
      accountType: 'BANK_CHECKING',
      currencyOrUnit: 'USD',
      initialBalance: '5000',
      cachedBalance: '5000',
      colorHex: '#2563EB',
      isArchived: 0,
      createdAt: Date.now(),
    });
    const mumId = await db.contacts.add({ name: 'Mum', contactType: 'PERSON' });

    // 1. Lend $2,000 to Mum (disbursed from Checking) with 2 installments
    const debtContractId = await createDebtContract({
      contactId: mumId,
      title: 'Car Repair Loan',
      contractType: 'LENT',
      principalAmount: '2000',
      disbursementAccountId: bankId,
      installmentCount: 2,
      firstInstallmentDueDate: Date.now() + 86_400_000,
    });

    expect((await db.accounts.get(bankId))?.cachedBalance).toBe('3000');

    // 2. Pay Installment #1 ($1,000 principal)
    const installments = await db.debtInstallments
      .where('debtContractId')
      .equals(debtContractId)
      .sortBy('installmentNumber');

    expect(installments).toHaveLength(2);

    await recordDebtRepayment({
      debtContractId,
      installmentId: installments[0].id!,
      accountId: bankId,
      principalPaid: '1000',
    });

    const contractAfterFirstPay = await db.debtContracts.get(debtContractId);
    const firstInstallment = await db.debtInstallments.get(installments[0].id!);

    expect(contractAfterFirstPay?.remainingAmount).toBe('1000');
    expect(contractAfterFirstPay?.status).toBe('ACTIVE');
    expect(firstInstallment?.status).toBe('PAID');
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe('4000');

    // 3. Forgive remaining balance manually (bank balance stays untouched)
    await updateDebtStatus(debtContractId, 'FORGIVEN');
    expect((await db.debtContracts.get(debtContractId))?.status).toBe('FORGIVEN');
    expect((await db.accounts.get(bankId))?.cachedBalance).toBe('4000');
  });
});