// src/components/settings/SettingsView.tsx
import { Fragment, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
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
import { getLanguageConfig } from '../../i18n';
import { PinSetupOutlet } from './PinSetupOutlet';
import { CategoriesOutlet } from './CategoriesOutlet';
import {
  BackupOutlet,
  ContactsOutlet,
  CurrencyOutlet,
  DateOutlet,
  DisplayOutlet,
  LanguageOutlet,
} from './SettingsOutlets';

export type SettingsSectionId =
  | 'pin'
  | 'backup'
  | 'date'
  | 'display'
  | 'currency'
  | 'categories'
  | 'contacts'
  | 'language';

function ChevronIcon({ isRtl }: { isRtl: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      style={{
        opacity: 0.5,
        transform: isRtl ? 'scaleX(-1)' : undefined,
      }}
    >
      <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
    </svg>
  );
}

function ArrowBackIcon({ isRtl }: { isRtl: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      style={{ transform: isRtl ? 'scaleX(-1)' : undefined }}
    >
      <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
    </svg>
  );
}

export function SettingsView() {
  const { t, i18n } = useTranslation();
  const isRtl = getLanguageConfig(i18n.language).dir === 'rtl';
  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(null);
  const settingsRows = useLiveQuery(() => db.settings.toArray(), []) ?? [];

  const settings = Object.fromEntries(
    settingsRows.map((row) => [row.key, row.value])
  ) as Record<string, string>;

  async function handleUpdateSetting(key: SettingKey, value: string) {
    await db.settings.put({ key, value });
  }

  const items: Array<{ id: SettingsSectionId; title: string }> = [
    { id: 'pin', title: t('settings.pin') },
    { id: 'backup', title: t('settings.backup') },
    { id: 'date', title: t('settings.date') },
    { id: 'display', title: t('settings.display') },
    { id: 'currency', title: t('settings.currency') },
    { id: 'categories', title: t('settings.categories') },
    { id: 'contacts', title: t('settings.contacts') },
    { id: 'language', title: t('settings.languages') },
  ];

  if (activeSection) {
    const activeItem = items.find((item) => item.id === activeSection)!;

    return (
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <IconButton
            size="small"
            aria-label={t('common.back')}
            onClick={() => setActiveSection(null)}
          >
            <ArrowBackIcon isRtl={isRtl} />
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

  return (
    <Card>
      <List disablePadding>
        {items.map((item, index) => (
          <Fragment key={item.id}>
            <ListItemButton onClick={() => setActiveSection(item.id)}>
              <ListItemText primary={item.title} />
              <ChevronIcon isRtl={isRtl} />
            </ListItemButton>
            {index < items.length - 1 && <Divider component="li" />}
          </Fragment>
        ))}
      </List>
    </Card>
  );
}