// src/test/e2e/settingsAndCategories.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { db, seedDatabase } from '@/core/db/database';
import {
  CategoryServiceError,
  createCategory,
  updateCategory,
  deleteCategory,
} from '@/core/services/categoryService';
import {
  clearPinCode,
  hasPinCode,
  sanitizePinInput,
  setPinCode,
  verifyPinCode,
} from '../../core/utils/pinSecurity';

beforeEach(async () => {
  await seedDatabase();
});

describe('Database & Security: Categories & PIN', () => {
  it('categoryService: enforces uniqueness, syncs parent color, and soft-deletes trees', async () => {
    // 1. Seeded parent + subcategories exist
    const food = await db.categories.where('name').equals('Food').first();
    expect(food?.id).toBeDefined();
    const foodSubs = await db.categories.where('parentId').equals(food!.id!).toArray();
    expect(foodSubs.length).toBeGreaterThan(0);

    // 2. Create custom parent + subcategory
    const parentId = await createCategory({ name: 'Crypto', colorHex: '#F59E0B' });
    const subId = await createCategory({ name: 'Hardware Wallet', parentId });
    expect((await db.categories.get(subId))?.colorHex).toBe('#F59E0B');

    // 3. Reject duplicate name in the same group (case-insensitive)
    await expect(createCategory({ name: 'crypto' })).rejects.toThrow(CategoryServiceError);

    // 4. Updating parent color cascades to its subcategories
    await updateCategory(parentId, { name: 'Crypto Assets', colorHex: '#10B981' });
    expect((await db.categories.get(subId))?.colorHex).toBe('#10B981');

    // 5. Soft-delete parent cascades isDeleted=1 to children without removing rows
    await deleteCategory(parentId);
    expect((await db.categories.get(parentId))?.isDeleted).toBe(1);
    expect((await db.categories.get(subId))?.isDeleted).toBe(1);
  });

  it('pinSecurity: enforces English digits, hashes with PBKDF2, verifies, and clears', async () => {
    // Rejects Persian digits, letters, and caps at 8 digits
    expect(sanitizePinInput('۱۲۳۴12ab3456789')).toBe('12345678');
    expect(hasPinCode()).toBe(false);

    await setPinCode('4821');
    expect(hasPinCode()).toBe(true);
    expect(await verifyPinCode('4821')).toBe(true);
    expect(await verifyPinCode('0000')).toBe(false);

    clearPinCode();
    expect(hasPinCode()).toBe(false);
    expect(await verifyPinCode('4821')).toBe(false);
  });
});