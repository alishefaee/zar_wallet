// src/components/ledger/transaction-form/TransactionMoreOptions.tsx
import { useTranslation } from 'react-i18next';
import {
    Chip,
    Collapse,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    TextField,
} from '@mui/material';
import type {
    Account,
    Contact,
    Tag,
    TransactionDirection,
} from '../../../core/db/types';

interface TransactionMoreOptionsProps {
    open: boolean;
    direction: TransactionDirection;
    accounts: Account[];
    accountId: number;
    onAccountChange: (accountId: number) => void;
    dateStr: string;
    onDateChange: (value: string) => void;
    contacts: Contact[];
    contactId: number | '';
    onContactChange: (id: number | '') => void;
    tagsEnabled: boolean;
    tags: Tag[];
    tagIds: number[];
    onToggleTag: (id: number) => void;
    description: string;
    onDescriptionChange: (value: string) => void;
}

export function TransactionMoreOptions({
    open,
    direction,
    accounts,
    accountId,
    onAccountChange,
    dateStr,
    onDateChange,
    contacts,
    contactId,
    onContactChange,
    tagsEnabled,
    tags,
    tagIds,
    onToggleTag,
    description,
    onDescriptionChange,
}: TransactionMoreOptionsProps) {
    const { t } = useTranslation();

    return (
        <Collapse in={open}>
            <Stack spacing={2}>
                <FormControl fullWidth size="small">
                    <InputLabel id="from-account-label">
                        {t('ledger.account')}
                    </InputLabel>
                    <Select
                        labelId="from-account-label"
                        label={t('ledger.account')}
                        value={accountId}
                        onChange={(e) => onAccountChange(Number(e.target.value))}
                    >
                        {accounts.map((acc) => (
                            <MenuItem key={acc.id} value={acc.id}>
                                {acc.name}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>

                <TextField
                    size="small"
                    type="date"
                    label={t('ledger.date')}
                    value={dateStr}
                    onChange={(e) => onDateChange(e.target.value)}
                    slotProps={{
                        inputLabel: { shrink: true },
                        htmlInput: { dir: 'ltr' },
                    }}
                    fullWidth
                />

                {direction !== 'TRANSFER' && contacts.length > 0 && (
                    <FormControl fullWidth size="small">
                        <InputLabel id="contact-label">
                            {direction === 'OUTFLOW'
                                ? t('ledger.payee')
                                : t('ledger.payer')}
                        </InputLabel>
                        <Select
                            labelId="contact-label"
                            label={
                                direction === 'OUTFLOW'
                                    ? t('ledger.payee')
                                    : t('ledger.payer')
                            }
                            value={contactId}
                            onChange={(e) => {
                                const val = String(e.target.value);
                                onContactChange(val === '' ? '' : Number(val));
                            }}
                        >
                            <MenuItem value="">{t('common.none')}</MenuItem>
                            {contacts.map((c) => (
                                <MenuItem key={c.id} value={c.id}>
                                    {c.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                )}

                {tagsEnabled && tags.length > 0 && (
                    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                        {tags.map((tag) => {
                            const active = tagIds.includes(tag.id!);
                            return (
                                <Chip
                                    key={tag.id}
                                    size="small"
                                    label={tag.name}
                                    color={active ? 'primary' : 'default'}
                                    variant={active ? 'filled' : 'outlined'}
                                    onClick={() => onToggleTag(tag.id!)}
                                />
                            );
                        })}
                    </Stack>
                )}

                <TextField
                    size="small"
                    label={t('ledger.description')}
                    value={description}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    multiline
                    minRows={2}
                    fullWidth
                />
            </Stack>
        </Collapse>
    );
}