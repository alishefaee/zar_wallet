// src/components/settings/CategoriesOutlet.tsx
import { Fragment, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Card,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { db } from '@/core/db/database';
import type { Category } from '@/core/db/types';
import {
  CategoryServiceError,
  createCategory,
  deleteCategory,
  updateCategory,
} from '@/core/services/categoryService';

const COLOR_SWATCHES = [
  '#EF4444', '#F97316', '#EAB308', '#10B981',
  '#14B8A6', '#0EA5E9', '#2563EB', '#6366F1',
  '#8B5CF6', '#EC4899', '#64748B', '#0F172A',
];

function EditIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
    </svg>
  );
}

function ExpandIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      style={{
        transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
        transition: 'transform 150ms ease',
        opacity: 0.6,
      }}
    >
      <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
    </svg>
  );
}

interface EditorState {
  open: boolean;
  mode: 'create' | 'edit';
  parentCategory: Category | null;
  editingCategory: Category | null;
  name: string;
  colorHex: string;
}

const INITIAL_EDITOR: EditorState = {
  open: false,
  mode: 'create',
  parentCategory: null,
  editingCategory: null,
  name: '',
  colorHex: COLOR_SWATCHES[6],
};

export function CategoriesOutlet() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editor, setEditor] = useState<EditorState>(INITIAL_EDITOR);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const categories =
    useLiveQuery(
      () => db.categories.where('isDeleted').equals(0).toArray(),
      []
    ) ?? [];

  const { parents, childrenByParent } = useMemo(() => {
    const query = search.trim().toLowerCase();
    const byParent = new Map<number, Category[]>();
    const mainList: Category[] = [];

    for (const cat of categories) {
      if (cat.parentId == null) {
        mainList.push(cat);
      } else {
        const list = byParent.get(cat.parentId) ?? [];
        list.push(cat);
        byParent.set(cat.parentId, list);
      }
    }

    for (const [key, subs] of byParent.entries()) {
      subs.sort((a, b) => a.name.localeCompare(b.name));
      byParent.set(key, subs);
    }

    mainList.sort((a, b) => a.name.localeCompare(b.name));

    if (!query) {
      return { parents: mainList, childrenByParent: byParent };
    }

    const filteredParents = mainList.filter((p) => {
      const parentMatches = p.name.toLowerCase().includes(query);
      const subs = byParent.get(p.id!) ?? [];
      return parentMatches || subs.some((s) => s.name.toLowerCase().includes(query));
    });

    return { parents: filteredParents, childrenByParent: byParent };
  }, [categories, search]);

  function openCreateParent() {
    setEditorError(null);
    setEditor({ ...INITIAL_EDITOR, open: true, mode: 'create' });
  }

  function openCreateSubcategory(parent: Category) {
    setEditorError(null);
    setEditor({
      ...INITIAL_EDITOR,
      open: true,
      mode: 'create',
      parentCategory: parent,
      colorHex: parent.colorHex,
    });
  }

  function openEdit(cat: Category, parent: Category | null = null) {
    setEditorError(null);
    setEditor({
      open: true,
      mode: 'edit',
      parentCategory: parent,
      editingCategory: cat,
      name: cat.name,
      colorHex: cat.colorHex,
    });
  }

  async function handleSave() {
    setEditorError(null);
    try {
      if (editor.mode === 'create') {
        await createCategory({
          name: editor.name,
          parentId: editor.parentCategory?.id ?? null,
          colorHex: editor.colorHex,
        });
        if (editor.parentCategory?.id) {
          setExpandedId(editor.parentCategory.id);
        }
      } else if (editor.editingCategory?.id) {
        await updateCategory(editor.editingCategory.id, {
          name: editor.name,
          colorHex: editor.parentCategory ? undefined : editor.colorHex,
        });
      }
      setEditor(INITIAL_EDITOR);
    } catch (err) {
      if (err instanceof CategoryServiceError) {
        if (err.code === 'CATEGORY_NAME_REQUIRED') {
          setEditorError(t('errors.categoryNameRequired'));
        } else if (err.code === 'CATEGORY_DUPLICATE') {
          setEditorError(t('errors.categoryDuplicate', err.meta ?? {}));
        } else {
          setEditorError(t('errors.categoryNotFound'));
        }
      } else {
        setEditorError(t('errors.saveFailed'));
      }
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget?.id) return;
    await deleteCategory(deleteTarget.id);
    if (expandedId === deleteTarget.id) setExpandedId(null);
    setDeleteTarget(null);
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1}>
        <TextField
          size="small"
          placeholder={t('categories.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          fullWidth
        />
        <Button
          variant="contained"
          onClick={openCreateParent}
          sx={{ whiteSpace: 'nowrap' }}
        >
          {t('common.add')}
        </Button>
      </Stack>

      <Card>
        <List disablePadding>
          {parents.length === 0 ? (
            <ListItem>
              <ListItemText
                primary={t('categories.emptyTitle')}
                secondary={t('categories.emptySubtitle')}
              />
            </ListItem>
          ) : (
            parents.map((parent, idx) => {
              const subs = childrenByParent.get(parent.id!) ?? [];
              const isExpanded =
                expandedId === parent.id || search.trim().length > 0;

              return (
                <Fragment key={parent.id}>
                  <ListItem
                    disablePadding
                    secondaryAction={
                      <Stack direction="row" spacing={0.25}>
                        <IconButton
                          size="small"
                          aria-label={`${t('common.edit')} ${parent.name}`}
                          onClick={() => openEdit(parent, null)}
                        >
                          <EditIcon />
                        </IconButton>
                        <IconButton
                          size="small"
                          aria-label={`${t('common.delete')} ${parent.name}`}
                          onClick={() => setDeleteTarget(parent)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Stack>
                    }
                  >
                    <ListItemButton
                      onClick={() =>
                        setExpandedId(expandedId === parent.id ? null : parent.id!)
                      }
                      sx={{ pr: 11 }}
                    >
                      <Box
                        sx={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          bgcolor: parent.colorHex,
                          mr: 1.5,
                          flexShrink: 0,
                        }}
                      />
                      <ListItemText
                        primary={parent.name}
                        secondary={t('categories.subcategoryCount', { count: subs.length })}
                      />
                      <ExpandIcon expanded={isExpanded} />
                    </ListItemButton>
                  </ListItem>

                  <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                    <Box sx={{ bgcolor: 'action.hover', pl: 3, pr: 1, py: 0.5 }}>
                      <List disablePadding dense>
                        {subs.map((sub) => (
                          <ListItem
                            key={sub.id}
                            secondaryAction={
                              <Stack direction="row" spacing={0.25}>
                                <IconButton
                                  size="small"
                                  aria-label={`${t('common.edit')} ${sub.name}`}
                                  onClick={() => openEdit(sub, parent)}
                                >
                                  <EditIcon />
                                </IconButton>
                                <IconButton
                                  size="small"
                                  aria-label={`${t('common.delete')} ${sub.name}`}
                                  onClick={() => setDeleteTarget(sub)}
                                >
                                  <DeleteIcon />
                                </IconButton>
                              </Stack>
                            }
                          >
                            <ListItemText primary={sub.name} />
                          </ListItem>
                        ))}
                        <ListItem sx={{ pt: 0.5, pb: 1 }}>
                          <Button
                            size="small"
                            variant="text"
                            onClick={() => openCreateSubcategory(parent)}
                          >
                            {t('categories.addSubcategory')}
                          </Button>
                        </ListItem>
                      </List>
                    </Box>
                  </Collapse>

                  {idx < parents.length - 1 && <Divider component="li" />}
                </Fragment>
              );
            })
          )}
        </List>
      </Card>

      {/* Create / Edit Dialog (Single Name Input) */}
      <Dialog
        open={editor.open}
        onClose={() => setEditor(INITIAL_EDITOR)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {editor.mode === 'create'
            ? editor.parentCategory
              ? t('categories.newSubcategory', { parent: editor.parentCategory.name })
              : t('categories.newCategory')
            : editor.parentCategory
              ? t('categories.editSubcategory')
              : t('categories.editCategory')}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {editorError && <Alert severity="error">{editorError}</Alert>}

            <TextField
              size="small"
              label={t('categories.nameLabel')}
              value={editor.name}
              onChange={(e) => setEditor({ ...editor, name: e.target.value })}
              autoFocus
              fullWidth
            />

            {!editor.parentCategory && (
              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary', display: 'block', mb: 1 }}
                >
                  {t('categories.colorLabel')}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                  {COLOR_SWATCHES.map((hex) => (
                    <Box
                      key={hex}
                      role="button"
                      tabIndex={0}
                      aria-label={hex}
                      onClick={() => setEditor({ ...editor, colorHex: hex })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          setEditor({ ...editor, colorHex: hex });
                        }
                      }}
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: hex,
                        cursor: 'pointer',
                        outline:
                          editor.colorHex === hex ? '2px solid currentColor' : 'none',
                        outlineOffset: 2,
                      }}
                    />
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditor(INITIAL_EDITOR)}>
            {t('common.cancel')}
          </Button>
          <Button variant="contained" onClick={handleSave}>
            {t('common.save')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {t('categories.deleteTitle', { name: deleteTarget?.name ?? '' })}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {deleteTarget?.parentId == null
              ? t('categories.deleteParentWarning')
              : t('categories.deleteSubWarning')}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmDelete}
          >
            {t('common.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}