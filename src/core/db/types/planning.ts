// src/db/types/planning.ts
import type { DecimalAmount, UnixTimestamp } from './common';

export type BudgetPeriod = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface Budget {
  id?: number;
  categoryId: number;
  amountLimit: DecimalAmount;
  period: BudgetPeriod;
  isActive: number;             // 0 or 1
  createdAt: UnixTimestamp;
}

export type SavingsGoalStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface SavingsGoal {
  id?: number;
  name: string;
  targetAmount: DecimalAmount;
  currentAmount: DecimalAmount;
  linkedAccountId?: number;
  targetDate?: UnixTimestamp;
  colorHex: string;
  status: SavingsGoalStatus;
  createdAt: UnixTimestamp;
}

export type ReminderRecurrence = 'NONE' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface Reminder {
  id?: number;
  title: string;
  amount?: DecimalAmount;
  dueDate: UnixTimestamp;
  recurrence: ReminderRecurrence;
  relatedDebtContractId?: number;
  relatedCategoryId?: number;
  isCompleted: number;          // 0 or 1
  notes?: string;               // Free-text (Persian digits allowed)
  createdAt: UnixTimestamp;
}