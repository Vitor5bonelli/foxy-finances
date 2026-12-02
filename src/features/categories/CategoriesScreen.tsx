import { useState } from 'preact/hooks';
import { Banner, Button, Card, ConfirmDialog, EmptyState, Field, ListItem, SegmentedControl, Sheet } from '../../ui';
import { ColorPicker, IconPicker } from '../more/forms';
import { ScreenHeader } from '../more/ScreenHeader';
import { deleteCategory, upsertCategory } from '../../state/actions';
import { data } from '../../state/store';
import { sortCategories } from '../../state/selectors';
import { PALETTE } from '../../storage/seed';
import { newId } from '../../domain/ids';
import type { Category } from '../../domain/types';
import { t } from '../../i18n/pt-BR';
import '../more/more.css';

const T = t.categories;
type Kind = Category['kind'];

function CategoryForm({ category, kind, onDone, onRemove }: { category: Category | null; kind: Kind; onDone: () => void; onRemove: () => void }) {
  const [name, setName] = useState(category?.name ?? '');
  const [icon, setIcon] = useState(category?.icon ?? 'tag');
  const [color, setColor] = useState(category?.color ?? PALETTE[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = name.trim() !== '';
  const go = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      await upsertCategory({ id: category?.id ?? newId(), name: name.trim(), icon, color, kind: category?.kind ?? kind, archived: category?.archived ?? false });
      onDone();
    } catch { setError(T.error); setBusy(false); }
  };
  return (
    <>
      <Field label={T.name} id="cat-name">
        <input id="cat-name" type="text" value={name} maxLength={30} onInput={(e) => setName(e.currentTarget.value)} />
      </Field>
      <Field label={T.icon}><IconPicker value={icon} onChange={setIcon} /></Field>
      <Field label={T.color}><ColorPicker value={color} onChange={setColor} /></Field>
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="fm-form-actions">
        <Button block disabled={!valid || busy} onClick={go}>{t.common.save}</Button>
        {category && <Button block variant="danger" onClick={onRemove}>{t.common.delete}</Button>}
      </div>
    </>
  );
}

export function CategoriesScreen() {
  const [kind, setKind] = useState<Kind>('expense');
  const [form, setForm] = useState<{ category: Category | null } | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);
  const [archiveOffer, setArchiveOffer] = useState<Category | null>(null);
  const [error, setError] = useState('');
  const all = sortCategories(data.value.categories.filter((c) => c.kind === kind));
  const active = all.filter((c) => !c.archived);
  const archived = all.filter((c) => c.archived);

  const remove = async () => {
    if (!removing) return;
    const c = removing;
    setRemoving(null);
    setError('');
    try {
      const result = await deleteCategory(c.id);
      setForm(null);
      if (result === 'in_use') setArchiveOffer(c);
    } catch { setError(T.error); }
  };
  const setArchived = async (c: Category, value: boolean) => {
    setError('');
    try { await upsertCategory({ ...c, archived: value }); } catch { setError(T.error); }
  };
  const archive = async () => {
    if (!archiveOffer) return;
    const c = archiveOffer;
    setArchiveOffer(null);
    await setArchived(c, true);
  };

  return (
    <div class="fm-screen">
      <ScreenHeader title={T.title} />
      {error && <Banner tone="danger">{error}</Banner>}
      <SegmentedControl<Kind> value={kind} onChange={setKind} options={[{ value: 'expense', label: T.expenses }, { value: 'income', label: T.incomes }]} />
      <div class="fm-actions fm-gap-top"><Button block onClick={() => setForm({ category: null })}>{T.add}</Button></div>
      {active.length === 0 ? <EmptyState icon="tag" text={T.empty} /> : (
        <Card>
          {active.map((c) => <ListItem key={c.id} icon={c.icon} color={c.color} title={c.name} onClick={() => setForm({ category: c })} />)}
        </Card>
      )}
      {archived.length > 0 && (
        <Card>
          <details class="fm-details">
            <summary>{T.archived(archived.length)}</summary>
            {archived.map((c) => (
              <ListItem
                key={c.id} icon={c.icon} color={c.color} title={c.name}
                right={<Button variant="ghost" onClick={() => setArchived(c, false)}>{T.restore}</Button>}
              />
            ))}
          </details>
        </Card>
      )}
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.category ? T.editTitle : T.newTitle}>
        {form && (
          <CategoryForm
            key={form.category?.id ?? 'new'} category={form.category} kind={kind} onDone={() => setForm(null)}
            onRemove={() => form.category && setRemoving(form.category)}
          />
        )}
      </Sheet>
      <ConfirmDialog open={!!removing} text={removing ? T.removeConfirm(removing.name) : ''} confirmLabel={t.common.delete} onConfirm={remove} onCancel={() => setRemoving(null)} />
      <ConfirmDialog open={!!archiveOffer} text={archiveOffer ? T.inUse(archiveOffer.name) : ''} confirmLabel={T.archive} onConfirm={archive} onCancel={() => setArchiveOffer(null)} />
    </div>
  );
}
