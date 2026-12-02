// src/components/settings/SettingsView.tsx
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Card,
  CardContent,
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

export function SettingsView() {
  const { mode, setMode } = useColorScheme();
  const settingsRows = useLiveQuery(() => db.settings.toArray(), []) ?? [];
  const tags = useLiveQuery(() => db.tags.toArray(), []) ?? [];

  const settings = Object.fromEntries(
    settingsRows.map((row) => [row.key, row.value])
  ) as Record<string, string>;

  async function updateSetting(key: SettingKey, value: string) {
    await db.settings.put({ key, value });
  }

  const language = settings.language ?? 'en';
  const calendarType = settings.calendar_type ?? 'gregorian';
  const baseCurrency = settings.base_currency ?? 'USD';
  const numberFormat = settings.number_format ?? '1,234.56';
  const dateFormat = settings.date_format ?? 'YYYY-MM-DD';
  const tagsEnabled = settings.tags_enabled !== 'false';
  const defaultTagId = settings.default_tag_id ?? '';

  return (
    <Stack spacing={2}>
      {/* Localization & Calendar */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
            Language & Calendar
          </Typography>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel id="lang-label">Language</InputLabel>
              <Select
                labelId="lang-label"
                label="Language"
                value={language}
                onChange={(e) => updateSetting('language', e.target.value)}
              >
                <MenuItem value="en">English (LTR)</MenuItem>
                <MenuItem value="fa">Persian / فارسی (RTL)</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel id="cal-label">Calendar</InputLabel>
              <Select
                labelId="cal-label"
                label="Calendar"
                value={calendarType}
                onChange={(e) => updateSetting('calendar_type', e.target.value)}
              >
                <MenuItem value="gregorian">Gregorian</MenuItem>
                <MenuItem value="jalali">Jalali (Shamsi)</MenuItem>
              </Select>
            </FormControl>

            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Calculations, amounts, and dates always use English digits (0–9).
            </Typography>
          </Stack>
        </CardContent>
      </Card>

      {/* Currency & Formatting */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
            Currency & Display
          </Typography>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel id="currency-label">Base Currency</InputLabel>
              <Select
                labelId="currency-label"
                label="Base Currency"
                value={baseCurrency}
                onChange={(e) => updateSetting('base_currency', e.target.value)}
              >
                <MenuItem value="USD">USD ($)</MenuItem>
                <MenuItem value="EUR">EUR (€)</MenuItem>
                <MenuItem value="IRR">IRR (Rial)</MenuItem>
                <MenuItem value="IRT">IRT (Toman)</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel id="num-format-label">Number Format</InputLabel>
              <Select
                labelId="num-format-label"
                label="Number Format"
                value={numberFormat}
                onChange={(e) => updateSetting('number_format', e.target.value)}
              >
                <MenuItem value="1,234.56">1,234.56</MenuItem>
                <MenuItem value="1.234,56">1.234,56</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel id="date-format-label">Date Format</InputLabel>
              <Select
                labelId="date-format-label"
                label="Date Format"
                value={dateFormat}
                onChange={(e) => updateSetting('date_format', e.target.value)}
              >
                <MenuItem value="YYYY-MM-DD">YYYY-MM-DD</MenuItem>
                <MenuItem value="YYYY/MM/DD">YYYY/MM/DD</MenuItem>
                <MenuItem value="DD/MM/YYYY">DD/MM/YYYY</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </CardContent>
      </Card>

      {/* Tags & Appearance */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
            Tags & Appearance
          </Typography>
          <Stack spacing={2}>
            <FormControlLabel
              control={
                <Switch
                  checked={tagsEnabled}
                  onChange={(e) =>
                    updateSetting('tags_enabled', String(e.target.checked))
                  }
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
                  onChange={(e) => updateSetting('default_tag_id', e.target.value)}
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

            <Divider />

            <FormControl fullWidth size="small">
              <InputLabel id="theme-mode-label">Theme</InputLabel>
              <Select
                labelId="theme-mode-label"
                label="Theme"
                value={mode ?? 'system'}
                onChange={(e) =>
                  setMode(e.target.value as 'light' | 'dark' | 'system')
                }
              >
                <MenuItem value="system">System</MenuItem>
                <MenuItem value="light">Light</MenuItem>
                <MenuItem value="dark">Dark</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}