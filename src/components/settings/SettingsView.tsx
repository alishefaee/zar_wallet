// src/components/settings/SettingsView.tsx
import { Fragment, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Card,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { db } from '../../db/database';
import type { SettingKey } from '../../db/types';
import {
  BackupOutlet,
  ContactsOutlet,
  CurrencyOutlet,
  DateOutlet,
  DisplayOutlet,
  LanguageOutlet,
} from './SettingsOutlets';
import { PinSetupOutlet } from './PinSetupOutlet';
import { CategoriesOutlet } from './CategoriesOutlet';
import { hasPinCode } from '../../utils/pinSecurity';

export type SettingsSectionId =
  | 'pin'
  | 'backup'
  | 'date'
  | 'display'
  | 'currency'
  | 'categories'
  | 'contacts'
  | 'language';

interface SettingsMenuItem {
  id: SettingsSectionId;
  title: string;
  subtitle: (settings: Record<string, string>) => string;
}

const SETTINGS_ITEMS: SettingsMenuItem[] = [
  { id: 'pin', title: 'PIN Setup', subtitle: () => (hasPinCode() ? 'Enabled' : 'Disabled') },
  { id: 'backup', title: 'Backup', subtitle: () => 'Google Drive & Excel' },
  {
    id: 'date',
    title: 'Date',
    subtitle: (s) => `${s.calendar_type === 'jalali' ? 'Jalali' : 'Gregorian'} • ${s.date_format ?? 'YYYY-MM-DD'}`,
  },
  {
    id: 'display',
    title: 'Display',
    subtitle: (s) => `Format ${s.number_format ?? '1,234.56'} • Tags ${s.tags_enabled === 'false' ? 'Off' : 'On'}`,
  },
  { id: 'currency', title: 'Currency', subtitle: (s) => s.base_currency ?? 'USD' },
  { id: 'categories', title: 'Categories', subtitle: () => 'Categories & subcategories' },
  { id: 'contacts', title: 'Contacts', subtitle: () => 'Payees, payers & lenders' },
  {
    id: 'language',
    title: 'Languages',
    subtitle: (s) => (s.language === 'fa' ? 'Persian (RTL)' : 'English (LTR)'),
  },
];

function ChevronRightIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style={{ opacity: 0.5 }}>
      <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
    </svg>
  );
}

function ArrowBackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
    </svg>
  );
}

export function SettingsView() {
  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(null);
  const settingsRows = useLiveQuery(() => db.settings.toArray(), []) ?? [];

  const settings = Object.fromEntries(
    settingsRows.map((row) => [row.key, row.value])
  ) as Record<string, string>;

  async function handleUpdateSetting(key: SettingKey, value: string) {
    await db.settings.put({ key, value });
  }

  // Outlet view
  if (activeSection) {
    const activeItem = SETTINGS_ITEMS.find((item) => item.id === activeSection)!;

    return (
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <IconButton
            size="small"
            aria-label="Back to settings"
            onClick={() => setActiveSection(null)}
          >
            <ArrowBackIcon />
          </IconButton>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {activeItem.title}
          </Typography>
        </Stack>

        {activeSection === 'pin' && <PinSetupOutlet />}
        {activeSection === 'backup' && <BackupOutlet />}
        {activeSection === 'date' && (
          <DateOutlet settings={settings} onUpdateSetting={handleUpdateSetting} />
        )}
        {activeSection === 'display' && (
          <DisplayOutlet settings={settings} onUpdateSetting={handleUpdateSetting} />
        )}
        {activeSection === 'currency' && (
          <CurrencyOutlet settings={settings} onUpdateSetting={handleUpdateSetting} />
        )}
        {activeSection === 'categories' && <CategoriesOutlet />}
        {activeSection === 'contacts' && <ContactsOutlet />}
        {activeSection === 'language' && (
          <LanguageOutlet settings={settings} onUpdateSetting={handleUpdateSetting} />
        )}
      </Stack>
    );
  }

  // Main settings list
  return (
    <Card>
      <List disablePadding>
        {SETTINGS_ITEMS.map((item, index) => (
          <Fragment key={item.id}>
            <ListItemButton onClick={() => setActiveSection(item.id)}>
              <ListItemText primary={item.title} secondary={item.subtitle(settings)} />
              <ChevronRightIcon />
            </ListItemButton>
            {index < SETTINGS_ITEMS.length - 1 && <Divider component="li" />}
          </Fragment>
        ))}
      </List>
    </Card>
  );
}