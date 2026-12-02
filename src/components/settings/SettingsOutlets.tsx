// src/components/settings/SettingsOutlets.tsx
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Alert,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  Typography,
  useColorScheme,
} from '@mui/material';
import { db } from '../../db/database';
import type { SettingKey } from '../../db/types';
import { useTranslation } from 'react-i18next';
import i18n, { SUPPORTED_LANGUAGES, applyDocumentDirection } from '../../i18n';

export interface OutletProps {
  settings: Record<string, string>;
  onUpdateSetting: (key: SettingKey, value: string) => Promise<void>;
}

export function PinSetupOutlet() {
  return (
    <Card>
      <CardContent>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            PIN Code Lock
          </Typography>
          <Chip label="Disabled" size="small" variant="outlined" />
        </Stack>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Protect your local wallet with a numeric PIN (0–9). Forgetting your PIN requires wiping
          local data and restoring from Google Drive.
        </Typography>
        <Alert severity="info">PIN setup &amp; encryption flow — coming soon.</Alert>
      </CardContent>
    </Card>
  );
}

export function BackupOutlet() {
  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Google Drive &amp; Excel
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Sync encrypted database snapshots to your Google Drive or export/import local Excel
          (.xlsx) files.
        </Typography>
        <Alert severity="info">Backup &amp; restore controls — coming soon.</Alert>
      </CardContent>
    </Card>
  );
}

export function DateOutlet({ settings, onUpdateSetting }: OutletProps) {
  const calendarType = settings.calendar_type ?? 'gregorian';
  const dateFormat = settings.date_format ?? 'YYYY-MM-DD';

  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <FormControl fullWidth size="small">
            <InputLabel id="cal-label">Calendar</InputLabel>
            <Select
              labelId="cal-label"
              label="Calendar"
              value={calendarType}
              onChange={(e) => onUpdateSetting('calendar_type', e.target.value)}
            >
              <MenuItem value="gregorian">Gregorian</MenuItem>
              <MenuItem value="jalali">Jalali (Shamsi)</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth size="small">
            <InputLabel id="date-format-label">Date Format</InputLabel>
            <Select
              labelId="date-format-label"
              label="Date Format"
              value={dateFormat}
              onChange={(e) => onUpdateSetting('date_format', e.target.value)}
            >
              <MenuItem value="YYYY-MM-DD">YYYY-MM-DD</MenuItem>
              <MenuItem value="YYYY/MM/DD">YYYY/MM/DD</MenuItem>
              <MenuItem value="DD/MM/YYYY">DD/MM/YYYY</MenuItem>
            </Select>
          </FormControl>

          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Dates always render with English digits (0–9) in both calendars.
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}

export function DisplayOutlet({ settings, onUpdateSetting }: OutletProps) {
  const { mode, setMode } = useColorScheme();
  const tags = useLiveQuery(() => db.tags.toArray(), []) ?? [];

  const numberFormat = settings.number_format ?? '1,234.56';
  const tagsEnabled = settings.tags_enabled !== 'false';
  const defaultTagId = settings.default_tag_id ?? '';

  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <FormControl fullWidth size="small">
            <InputLabel id="theme-mode-label">Theme</InputLabel>
            <Select
              labelId="theme-mode-label"
              label="Theme"
              value={mode ?? 'system'}
              onChange={(e) => setMode(e.target.value as 'light' | 'dark' | 'system')}
            >
              <MenuItem value="system">System</MenuItem>
              <MenuItem value="light">Light</MenuItem>
              <MenuItem value="dark">Dark</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth size="small">
            <InputLabel id="num-format-label">Number Format</InputLabel>
            <Select
              labelId="num-format-label"
              label="Number Format"
              value={numberFormat}
              onChange={(e) => onUpdateSetting('number_format', e.target.value)}
            >
              <MenuItem value="1,234.56">1,234.56</MenuItem>
              <MenuItem value="1.234,56">1.234,56</MenuItem>
            </Select>
          </FormControl>

          <Divider />

          <FormControlLabel
            control={
              <Switch
                checked={tagsEnabled}
                onChange={(e) => onUpdateSetting('tags_enabled', String(e.target.checked))}
              />
            }
            label="Enable Transaction Tags"
          />

          {tagsEnabled && (
            <FormControl fullWidth size="small">
              <InputLabel id="default-tag-label">Default Tag</InputLabel>
              <Select
                labelId="default-tag-label"
                label="Default Tag"
                value={defaultTagId}
                onChange={(e) => onUpdateSetting('default_tag_id', e.target.value)}
              >
                <MenuItem value="">None</MenuItem>
                {tags.map((tag) => (
                  <MenuItem key={tag.id} value={String(tag.id)}>
                    {tag.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function CurrencyOutlet({ settings, onUpdateSetting }: OutletProps) {
  const baseCurrency = settings.base_currency ?? 'USD';

  return (
    <Card>
      <CardContent>
        <FormControl fullWidth size="small">
          <InputLabel id="currency-label">Base Currency</InputLabel>
          <Select
            labelId="currency-label"
            label="Base Currency"
            value={baseCurrency}
            onChange={(e) => onUpdateSetting('base_currency', e.target.value)}
          >
            <MenuItem value="USD">USD ($)</MenuItem>
            <MenuItem value="EUR">EUR (€)</MenuItem>
            <MenuItem value="IRR">IRR (Rial)</MenuItem>
            <MenuItem value="IRT">IRT (Toman)</MenuItem>
          </Select>
        </FormControl>
      </CardContent>
    </Card>
  );
}

export function CategoriesOutlet() {
  const count = useLiveQuery(() => db.categories.where('isDeleted').equals(0).count(), []) ?? 0;

  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Categories &amp; Subcategories
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Active categories in database: <strong>{count}</strong>
        </Typography>
        <Alert severity="info">Category &amp; subcategory editor — coming soon.</Alert>
      </CardContent>
    </Card>
  );
}

export function ContactsOutlet() {
  const count = useLiveQuery(() => db.contacts.count(), []) ?? 0;

  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Contacts (Payees, Payers &amp; Lenders)
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Saved contacts: <strong>{count}</strong>
        </Typography>
        <Alert severity="info">Contacts directory manager — coming soon.</Alert>
      </CardContent>
    </Card>
  );
}

export function LanguageOutlet({ settings, onUpdateSetting }: OutletProps) {
  const { t } = useTranslation();
  const language = settings.language ?? 'en';

  async function handleChange(code: string) {
    await onUpdateSetting('language', code);
    await i18n.changeLanguage(code);
    applyDocumentDirection(code);
  }

  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <FormControl fullWidth size="small">
            <InputLabel id="lang-label">{t('settings.languageLabel')}</InputLabel>
            <Select
              labelId="lang-label"
              label={t('settings.languageLabel')}
              value={language}
              onChange={(e) => void handleChange(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <MenuItem key={lang.code} value={lang.code}>
                  {lang.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {t('settings.englishDigitsNote')}
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}