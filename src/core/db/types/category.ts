// src/db/types/category.ts

export interface Category {
  id?: number;
  parentId?: number | null;     // null = Main Category, number = Subcategory
  name: string;
  colorHex: string;
  iconName?: string;
  isSystemPredefined: number;   // 0 or 1
  isDeleted: number;            // 0 or 1 (soft delete)
}

export interface Tag {
  id?: number;
  name: string;
  colorHex: string;
}