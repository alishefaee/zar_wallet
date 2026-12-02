// src/db/database.ts
import Dexie, { type Table } from 'dexie';
import type {
  Account,
  AssetLot,
  Budget,
  Category,
  Contact,
  DebtContract,
  DebtInstallment,
  Reminder,
  SavingsGoal,
  Tag,
  Transaction,
  TransactionSplit,
  UserSetting,
} from './types';

export class ZarWalletDB extends Dexie {
  settings!: Table<UserSetting, string>;
  accounts!: Table<Account, number>;
  assetLots!: Table<AssetLot, number>;
  categories!: Table<Category, number>;
  tags!: Table<Tag, number>;
  contacts!: Table<Contact, number>;
  debtContracts!: Table<DebtContract, number>;
  debtInstallments!: Table<DebtInstallment, number>;
  transactions!: Table<Transaction, number>;
  transactionSplits!: Table<TransactionSplit, number>;
  budgets!: Table<Budget, number>;
  savingsGoals!: Table<SavingsGoal, number>;
  reminders!: Table<Reminder, number>;

  constructor() {
    super('ZarWalletDB');
    this.version(1).stores({
      settings: 'key',
      accounts: '++id, accountType, currencyOrUnit, isArchived',
      assetLots: '++id, accountId, purchasedAt, quantityRemaining',
      categories: '++id, parentId, name, isDeleted',
      tags: '++id, &name',
      contacts: '++id, name, contactType',
      debtContracts: '++id, contactId, contractType, status, nextDueDate',
      debtInstallments:
        '++id, debtContractId, installmentNumber, dueDate, status, paymentTransactionId',
      transactions:
        '++id, accountId, toAccountId, direction, transactionDate, contactId, *tagIds',
      transactionSplits:
        '++id, transactionId, categoryId, debtContractId, debtRole, amount',
      budgets: '++id, categoryId, period, isActive',
      savingsGoals: '++id, linkedAccountId, status, targetDate',
      reminders: '++id, dueDate, isCompleted, relatedDebtContractId',
    });
  }
}

export const db = new ZarWalletDB();

interface SeedCategoryNode {
  name: string;
  nameFa: string;
  colorHex: string;
  subcategories?: Array<{ name: string; nameFa: string }>;
}

export const PREDEFINED_CATEGORIES: SeedCategoryNode[] = [
  {
    name: 'Automobile',
    nameFa: 'خودرو و وسایل نقلیه',
    colorHex: '#475569',
    subcategories: [
      { name: 'AAA or Road Services', nameFa: 'امداد خودرو' },
      { name: 'Fuel', nameFa: 'سوخت' },
      { name: 'Insurance', nameFa: 'بیمه' },
      { name: 'Lease', nameFa: 'اجاره / لیزینگ' },
      { name: 'Maintenance', nameFa: 'تعمیر و نگهداری' },
      { name: 'Mileage', nameFa: 'کارکرد / مسافت' },
      { name: 'Registration', nameFa: 'عوارض و پلاک' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Car',
    nameFa: 'ماشین',
    colorHex: '#64748B',
    subcategories: [
      { name: 'Fuel', nameFa: 'بنزین و سوخت' },
      { name: 'Maintenance', nameFa: 'تعمیر و سرویس' },
      { name: 'Parking & Tolls', nameFa: 'پارکینگ و عوارض' },
      { name: 'Insurance', nameFa: 'بیمه ماشین' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Motorcycle',
    nameFa: 'موتورسیکلت',
    colorHex: '#334155',
    subcategories: [
      { name: 'Fuel', nameFa: 'سوخت' },
      { name: 'Maintenance', nameFa: 'تعمیر و نگهداری' },
      { name: 'Insurance', nameFa: 'بیمه موتور' },
      { name: 'Gear & Accessories', nameFa: 'لوازم و تجهیزات' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Digital',
    nameFa: 'دیجیتال و اینترنت',
    colorHex: '#2563EB',
    subcategories: [
      { name: 'Mobile Data & Top-up', nameFa: 'اینترنت و شارژ موبایل' },
      { name: 'Subscriptions & Streaming', nameFa: 'اشتراک‌ها و استریم' },
      { name: 'VPN & Proxy', nameFa: 'وی‌پی‌ان و فیلترشکن' },
      { name: 'Cloud Storage & Hosting', nameFa: 'فضای ابری و هاست' },
      { name: 'Software & Apps', nameFa: 'نرم‌افزار و اپلیکیشن' },
      { name: 'Domain & Web Services', nameFa: 'دامنه و سرویس‌های وب' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Education',
    nameFa: 'آموزش',
    colorHex: '#7C3AED',
    subcategories: [
      { name: 'Tuition', nameFa: 'شهریه' },
      { name: 'Books & Materials', nameFa: 'کتاب و جزوه' },
      { name: 'Online Courses', nameFa: 'دوره‌های آنلاین' },
      { name: 'Exams & Certifications', nameFa: 'آزمون و مدارک' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Entertainment',
    nameFa: 'سرگرمی',
    colorHex: '#EC4899',
    subcategories: [
      { name: 'Concert', nameFa: 'کنسرت' },
      { name: 'Gym', nameFa: 'باشگاه' },
      { name: 'Movies', nameFa: 'سینما و فیلم' },
      { name: 'Party', nameFa: 'مهمانی' },
      { name: 'Sports', nameFa: 'ورزش' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Family',
    nameFa: 'خانواده',
    colorHex: '#F43F5E',
    subcategories: [
      { name: 'Child Care', nameFa: 'مراقبت از کودک' },
      { name: 'Child Education', nameFa: 'آموزش کودک' },
      { name: 'Toy', nameFa: 'اسباب‌بازی' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Food',
    nameFa: 'خوراک و غذا',
    colorHex: '#F97316',
    subcategories: [
      { name: 'Groceries', nameFa: 'خواربار و سوپرمارکت' },
      { name: 'Restaurant', nameFa: 'رستوران و کافه' },
      { name: 'Snack', nameFa: 'تنقلات و میان‌وعده' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Health Care',
    nameFa: 'بهداشت و درمان',
    colorHex: '#EF4444',
    subcategories: [
      { name: 'Dental', nameFa: 'دندانپزشکی' },
      { name: 'Eye Care', nameFa: 'چشم‌پزشکی و عینک' },
      { name: 'Health Insurance', nameFa: 'بیمه درمانی' },
      { name: 'Medical', nameFa: 'پزشک و کلینیک' },
      { name: 'Nutrition', nameFa: 'تغذیه و مکمل' },
      { name: 'Prescription', nameFa: 'داروخانه و نسخه' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Home Office',
    nameFa: 'دفتر کار خانگی',
    colorHex: '#0284C7',
    subcategories: [
      { name: 'Computer', nameFa: 'کامپیوتر و لپ‌تاپ' },
      { name: 'Electronics', nameFa: 'لوازم الکترونیکی' },
      { name: 'Office Furniture', nameFa: 'مبلمان اداری' },
      { name: 'Office Supply', nameFa: 'لوازم اداری' },
      { name: 'Stationery', nameFa: 'لوازم‌التحریر' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Household',
    nameFa: 'خانه و مسکن',
    colorHex: '#D97706',
    subcategories: [
      { name: 'Appliance', nameFa: 'لوازم خانگی' },
      { name: 'Consumables', nameFa: 'اقلام مصرفی منزل' },
      { name: 'Home Maintenance', nameFa: 'تعمیرات منزل' },
      { name: 'Homeowner Fees', nameFa: 'شارژ ساختمان' },
      { name: 'Household Tools', nameFa: 'ابزارآلات خانگی' },
      { name: 'Miscellaneous Household Items', nameFa: 'لوازم متفرقه منزل' },
      { name: 'Postage', nameFa: 'پست و ارسال' },
      { name: 'Rent', nameFa: 'اجاره خانه' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Insurance',
    nameFa: 'بیمه',
    colorHex: '#0D9488',
    subcategories: [
      { name: 'Auto', nameFa: 'بیمه خودرو' },
      { name: 'Health', nameFa: 'بیمه سلامت' },
      { name: 'Home', nameFa: 'بیمه منزل' },
      { name: 'Life', nameFa: 'بیمه عمر' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Loans',
    nameFa: 'وام و اقساط',
    colorHex: '#B91C1C',
    subcategories: [
      { name: 'Auto', nameFa: 'وام خودرو' },
      { name: 'Home Equity', nameFa: 'وام تعمیرات / مسکن' },
      { name: 'Mortgage', nameFa: 'رهن و وام مسکن' },
      { name: 'Student', nameFa: 'وام دانشجویی' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Personal',
    nameFa: 'شخصی',
    colorHex: '#8B5CF6',
    subcategories: [
      { name: 'Clothing', nameFa: 'پوشاک و کفش' },
      { name: 'Donation', nameFa: 'خیریه و کمک' },
      { name: 'Gift', nameFa: 'هدیه' },
      { name: 'Personal Care', nameFa: 'بهداشت و مراقبت شخصی' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Tax',
    nameFa: 'مالیات و کارمزد',
    colorHex: '#6B7280',
    subcategories: [
      { name: 'Fee', nameFa: 'کارمزد و عوارض' },
      { name: 'Property Tax', nameFa: 'مالیات املاک' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Travel',
    nameFa: 'سفر و حمل‌ونقل',
    colorHex: '#0EA5E9',
    subcategories: [
      { name: 'Airplane', nameFa: 'هواپیما' },
      { name: 'Car Rental', nameFa: 'اجاره خودرو' },
      { name: 'Food', nameFa: 'غذا در سفر' },
      { name: 'Hotel', nameFa: 'هتل و اقامت' },
      { name: 'Taxi', nameFa: 'تاکسی و تاکسی اینترنتی' },
      { name: 'Other Transportation', nameFa: 'سایر حمل‌ونقل' },
      { name: 'Misc', nameFa: 'متفرقه' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Utilities',
    nameFa: 'قبوض و خدمات',
    colorHex: '#EAB308',
    subcategories: [
      { name: 'Cable TV', nameFa: 'تلویزیون کابلی / اشتراک' },
      { name: 'Electric', nameFa: 'برق' },
      { name: 'Garbage', nameFa: 'پسماند و شهرداری' },
      { name: 'Gas', nameFa: 'گاز' },
      { name: 'Internet', nameFa: 'اینترنت خانگی' },
      { name: 'Telephone', nameFa: 'تلفن' },
      { name: 'Water', nameFa: 'آب' },
    ],
  },
  {
    name: 'Vacation',
    nameFa: 'تفریح و تعطیلات',
    colorHex: '#14B8A6',
    subcategories: [
      { name: 'Airplane', nameFa: 'هواپیما' },
      { name: 'Car Rental', nameFa: 'اجاره خودرو' },
      { name: 'Food', nameFa: 'غذا' },
      { name: 'Hotel', nameFa: 'هتل و اقامتگاه' },
      { name: 'Taxi', nameFa: 'تاکسی' },
      { name: 'Other Transportation', nameFa: 'سایر حمل‌ونقل' },
      { name: 'Misc', nameFa: 'متفرقه' },
      { name: 'Other', nameFa: 'سایر' },
    ],
  },
  {
    name: 'Income',
    nameFa: 'درآمد',
    colorHex: '#10B981',
    subcategories: [
      { name: 'Salary', nameFa: 'حقوق و دستمزد' },
      { name: 'Equities', nameFa: 'سهام و سود سرمایه' },
      { name: 'Personal Savings', nameFa: 'سود پس‌انداز' },
      { name: 'Rents and Royalties', nameFa: 'اجاره و حق امتیاز' },
      { name: 'Part-time Work', nameFa: 'کار پاره‌وقت / فریلنس' },
      { name: 'Annuities', nameFa: 'مستمری و بازنشستگی' },
      { name: 'Other', nameFa: 'سایر درآمدها' },
    ],
  },
  {
    name: 'Other',
    nameFa: 'سایر',
    colorHex: '#94A3B8',
  },
];

const DEFAULT_TAGS: Array<Omit<Tag, 'id'>> = [
  { name: 'Personal', nameFa: 'شخصی', colorHex: '#6366F1' },
  { name: 'Work', nameFa: 'کاری', colorHex: '#0EA5E9' },
  { name: 'Home', nameFa: 'خانه', colorHex: '#F59E0B' },
  { name: 'Friends', nameFa: 'دوستان', colorHex: '#10B981' },
];

const DEFAULT_SETTINGS: UserSetting[] = [
  { key: 'language', value: 'en' },
  { key: 'calendar_type', value: 'gregorian' },
  { key: 'base_currency', value: 'USD' },
  { key: 'number_format', value: '1,234.56' },
  { key: 'date_format', value: 'YYYY-MM-DD' },
  { key: 'tags_enabled', value: 'true' },
];

export async function seedDatabase(): Promise<void> {
  await db.transaction(
    'rw',
    [db.settings, db.tags, db.categories],
    async () => {
      // 1. Seed default settings if missing
      const existingSettingsCount = await db.settings.count();
      if (existingSettingsCount === 0) {
        await db.settings.bulkPut(DEFAULT_SETTINGS);
      }

      // 2. Seed default tags and assign 'Personal' as default_tag_id
      const existingTagsCount = await db.tags.count();
      if (existingTagsCount === 0) {
        const personalTagId = await db.tags.add(DEFAULT_TAGS[0]);
        await db.tags.bulkAdd(DEFAULT_TAGS.slice(1));
        await db.settings.put({
          key: 'default_tag_id',
          value: String(personalTagId),
        });
      }

      // 3. Seed two-tier predefined categories
      const existingCategoriesCount = await db.categories.count();
      if (existingCategoriesCount === 0) {
        for (const parent of PREDEFINED_CATEGORIES) {
          const parentId = await db.categories.add({
            parentId: null,
            name: parent.name,
            nameFa: parent.nameFa,
            colorHex: parent.colorHex,
            isSystemPredefined: 1,
            isDeleted: 0,
          });

          if (parent.subcategories?.length) {
            await db.categories.bulkAdd(
              parent.subcategories.map((sub) => ({
                parentId,
                name: sub.name,
                nameFa: sub.nameFa,
                colorHex: parent.colorHex,
                isSystemPredefined: 1,
                isDeleted: 0,
              }))
            );
          }
        }
      }
    }
  );
}

export async function wipeLocalDatabase(): Promise<void> {
  db.close();
  await Dexie.delete('ZarWalletDB');
  await db.open();
  await seedDatabase();
}