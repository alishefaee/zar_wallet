// src/db/types/settings.ts

export type AppLanguage = string;
export type CalendarType = 'gregorian' | 'jalali';

export type SettingKey =
  | 'language'
  | 'calendar_type'
  | 'base_currency'
  | 'number_format'
  | 'date_format'
  | 'tags_enabled'
  | 'default_tag_id';

export interface UserSetting {
  key: SettingKey | string;
  value: string;
}