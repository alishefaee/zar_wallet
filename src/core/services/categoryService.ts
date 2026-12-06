// src/services/categoryService.ts
import { db } from '@/core/db/database';

export type CategoryErrorCode =
  | 'CATEGORY_NAME_REQUIRED'
  | 'CATEGORY_DUPLICATE'
  | 'CATEGORY_NOT_FOUND';

export class CategoryServiceError extends Error {
  code: CategoryErrorCode;
  meta?: Record<string, string>;

  constructor(code: CategoryErrorCode, meta?: Record<string, string>) {
    super(code);
    this.code = code;
    this.meta = meta;
  }
}

export interface CreateCategoryInput {
  name: string;
  parentId?: number | null;
  colorHex?: string;
}

export interface UpdateCategoryInput {
  name: string;
  colorHex?: string;
}

export async function createCategory(input: CreateCategoryInput): Promise<number> {
  const trimmedName = input.name.trim();
  const parentId = input.parentId ?? null;

  if (!trimmedName) {
    throw new CategoryServiceError('CATEGORY_NAME_REQUIRED');
  }

  return db.transaction('rw', db.categories, async () => {
    const siblings = await db.categories
      .where('isDeleted')
      .equals(0)
      .filter((c) => (c.parentId ?? null) === parentId)
      .toArray();

    if (siblings.some((c) => c.name.toLowerCase() === trimmedName.toLowerCase())) {
      throw new CategoryServiceError('CATEGORY_DUPLICATE', { name: trimmedName });
    }

    let resolvedColor = input.colorHex ?? '#64748B';
    if (parentId !== null && !input.colorHex) {
      const parent = await db.categories.get(parentId);
      if (parent) resolvedColor = parent.colorHex;
    }

    return db.categories.add({
      parentId,
      name: trimmedName,
      colorHex: resolvedColor,
      isSystemPredefined: 0,
      isDeleted: 0,
    });
  });
}

export async function updateCategory(
  id: number,
  input: UpdateCategoryInput
): Promise<void> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new CategoryServiceError('CATEGORY_NAME_REQUIRED');
  }

  await db.transaction('rw', db.categories, async () => {
    const existing = await db.categories.get(id);
    if (!existing) {
      throw new CategoryServiceError('CATEGORY_NOT_FOUND');
    }

    const parentId = existing.parentId ?? null;
    const siblings = await db.categories
      .where('isDeleted')
      .equals(0)
      .filter((c) => (c.parentId ?? null) === parentId && c.id !== id)
      .toArray();

    if (siblings.some((c) => c.name.toLowerCase() === trimmedName.toLowerCase())) {
      throw new CategoryServiceError('CATEGORY_DUPLICATE', { name: trimmedName });
    }

    const nextColor = input.colorHex ?? existing.colorHex;

    await db.categories.update(id, {
      name: trimmedName,
      colorHex: nextColor,
    });

    if (parentId === null && nextColor !== existing.colorHex) {
      await db.categories
        .where('parentId')
        .equals(id)
        .modify({ colorHex: nextColor });
    }
  });
}

export async function deleteCategory(id: number): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    await db.categories.update(id, { isDeleted: 1 });
    await db.categories.where('parentId').equals(id).modify({ isDeleted: 1 });
  });
}