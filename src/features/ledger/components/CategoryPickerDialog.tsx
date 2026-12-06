// src/components/ledger/CategoryPickerDialog.tsx
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  getSmartCategories,
  type SmartCategoryOption,
} from '@/core/services/ledgerQueryService';

interface CategoryPickerDialogProps {
  open: boolean;
  selectedCategoryId?: number;
  onClose: () => void;
  onSelect: (option: SmartCategoryOption) => void;
}

export function CategoryPickerDialog({
  open,
  selectedCategoryId,
  onClose,
  onSelect,
}: CategoryPickerDialogProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  const smart = useLiveQuery(() => getSmartCategories(), [open]) ?? {
    recent: [],
    mostUsed: [],
    all: [],
  };

  const filteredAll = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return smart.all;
    return smart.all.filter((opt:any) =>
      opt.displayLabel.toLowerCase().includes(q)
    );
  }, [smart.all, search]);

  function handlePick(opt: SmartCategoryOption) {
    onSelect(opt);
    setSearch('');
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('ledger.selectCategory')}</DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        <Stack spacing={2}>
          <TextField
            size="small"
            placeholder={t('categories.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
            fullWidth
          />

          {!search.trim() && smart.recent.length > 0 && (
            <Box>
              <Typography
                variant="caption"
                sx={{ color: 'text.secondary', display: 'block', mb: 0.75 }}
              >
                {t('ledger.recentCategories')}
              </Typography>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                {smart.recent.map((opt:any) => (
                  <Chip
                    key={`rec-${opt.category.id}`}
                    size="small"
                    label={opt.displayLabel}
                    variant={
                      opt.category.id === selectedCategoryId ? 'filled' : 'outlined'
                    }
                    color={
                      opt.category.id === selectedCategoryId ? 'primary' : 'default'
                    }
                    onClick={() => handlePick(opt)}
                  />
                ))}
              </Stack>
            </Box>
          )}

          {!search.trim() && smart.mostUsed.length > 0 && (
            <Box>
              <Typography
                variant="caption"
                sx={{ color: 'text.secondary', display: 'block', mb: 0.75 }}
              >
                {t('ledger.mostUsedCategories')}
              </Typography>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                {smart.mostUsed.map((opt:any) => (
                  <Chip
                    key={`top-${opt.category.id}`}
                    size="small"
                    label={opt.displayLabel}
                    variant={
                      opt.category.id === selectedCategoryId ? 'filled' : 'outlined'
                    }
                    color={
                      opt.category.id === selectedCategoryId ? 'primary' : 'default'
                    }
                    onClick={() => handlePick(opt)}
                  />
                ))}
              </Stack>
            </Box>
          )}

          <Divider />

          <List disablePadding dense sx={{ maxHeight: 300, overflowY: 'auto' }}>
            {filteredAll.map((opt:any) => (
              <ListItemButton
                key={opt.category.id}
                selected={opt.category.id === selectedCategoryId}
                onClick={() => handlePick(opt)}
              >
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    bgcolor: opt.category.colorHex,
                    mr: 1.5,
                    flexShrink: 0,
                  }}
                />
                <ListItemText primary={opt.displayLabel} />
              </ListItemButton>
            ))}
          </List>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
      </DialogActions>
    </Dialog>
  );
}