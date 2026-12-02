// src/db/seedData.ts
import type { Tag, UserSetting } from './types';

export interface SeedCategoryNode {
  name: string;
  colorHex: string;
  subcategories?: string[];
}

export const PREDEFINED_CATEGORIES: SeedCategoryNode[] = [
  {
    name: 'Automobile',
    colorHex: '#475569',
    subcategories: [
      'AAA or Road Services',
      'Fuel',
      'Insurance',
      'Lease',
      'Maintenance',
      'Mileage',
      'Registration',
      'Other',
    ],
  },
  {
    name: 'Car',
    colorHex: '#64748B',
    subcategories: ['Fuel', 'Maintenance', 'Parking & Tolls', 'Insurance', 'Other'],
  },
  {
    name: 'Motorcycle',
    colorHex: '#334155',
    subcategories: ['Fuel', 'Maintenance', 'Insurance', 'Gear & Accessories', 'Other'],
  },
  {
    name: 'Digital',
    colorHex: '#2563EB',
    subcategories: [
      'Mobile Data & Top-up',
      'Subscriptions & Streaming',
      'VPN & Proxy',
      'Cloud Storage & Hosting',
      'Software & Apps',
      'Domain & Web Services',
      'Other',
    ],
  },
  {
    name: 'Education',
    colorHex: '#7C3AED',
    subcategories: [
      'Tuition',
      'Books & Materials',
      'Online Courses',
      'Exams & Certifications',
      'Other',
    ],
  },
  {
    name: 'Entertainment',
    colorHex: '#EC4899',
    subcategories: ['Concert', 'Gym', 'Movies', 'Party', 'Sports', 'Other'],
  },
  {
    name: 'Family',
    colorHex: '#F43F5E',
    subcategories: ['Child Care', 'Child Education', 'Toy', 'Other'],
  },
  {
    name: 'Food',
    colorHex: '#F97316',
    subcategories: ['Groceries', 'Restaurant', 'Snack', 'Other'],
  },
  {
    name: 'Health Care',
    colorHex: '#EF4444',
    subcategories: [
      'Dental',
      'Eye Care',
      'Health Insurance',
      'Medical',
      'Nutrition',
      'Prescription',
      'Other',
    ],
  },
  {
    name: 'Home Office',
    colorHex: '#0284C7',
    subcategories: [
      'Computer',
      'Electronics',
      'Office Furniture',
      'Office Supply',
      'Stationery',
      'Other',
    ],
  },
  {
    name: 'Household',
    colorHex: '#D97706',
    subcategories: [
      'Appliance',
      'Consumables',
      'Home Maintenance',
      'Homeowner Fees',
      'Household Tools',
      'Miscellaneous Household Items',
      'Postage',
      'Rent',
      'Other',
    ],
  },
  {
    name: 'Insurance',
    colorHex: '#0D9488',
    subcategories: ['Auto', 'Health', 'Home', 'Life', 'Other'],
  },
  {
    name: 'Loans',
    colorHex: '#B91C1C',
    subcategories: ['Auto', 'Home Equity', 'Mortgage', 'Student', 'Other'],
  },
  {
    name: 'Personal',
    colorHex: '#8B5CF6',
    subcategories: ['Clothing', 'Donation', 'Gift', 'Personal Care', 'Other'],
  },
  {
    name: 'Tax',
    colorHex: '#6B7280',
    subcategories: ['Fee', 'Property Tax', 'Other'],
  },
  {
    name: 'Travel',
    colorHex: '#0EA5E9',
    subcategories: [
      'Airplane',
      'Car Rental',
      'Food',
      'Hotel',
      'Taxi',
      'Other Transportation',
      'Misc',
      'Other',
    ],
  },
  {
    name: 'Utilities',
    colorHex: '#EAB308',
    subcategories: [
      'Cable TV',
      'Electric',
      'Garbage',
      'Gas',
      'Internet',
      'Telephone',
      'Water',
    ],
  },
  {
    name: 'Vacation',
    colorHex: '#14B8A6',
    subcategories: [
      'Airplane',
      'Car Rental',
      'Food',
      'Hotel',
      'Taxi',
      'Other Transportation',
      'Misc',
      'Other',
    ],
  },
  {
    name: 'Income',
    colorHex: '#10B981',
    subcategories: [
      'Salary',
      'Equities',
      'Personal Savings',
      'Rents and Royalties',
      'Part-time Work',
      'Annuities',
      'Other',
    ],
  },
  {
    name: 'Other',
    colorHex: '#94A3B8',
  },
];

export const DEFAULT_TAGS: Array<Omit<Tag, 'id'>> = [
  { name: 'Personal', colorHex: '#6366F1' },
  { name: 'Work', colorHex: '#0EA5E9' },
  { name: 'Home', colorHex: '#F59E0B' },
  { name: 'Friends', colorHex: '#10B981' },
];

export const DEFAULT_SETTINGS: UserSetting[] = [
  { key: 'language', value: 'en' },
  { key: 'calendar_type', value: 'gregorian' },
  { key: 'base_currency', value: 'USD' },
  { key: 'number_format', value: '1,234.56' },
  { key: 'date_format', value: 'YYYY-MM-DD' },
  { key: 'tags_enabled', value: 'true' },
];