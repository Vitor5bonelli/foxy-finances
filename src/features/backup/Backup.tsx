import { useRef, useState } from 'preact/hooks';
import { Banner, Button, Card, ConfirmDialog } from '../../ui';
import { restoreFromText, updateSettings, wipeAll } from '../../state/actions';
import { data } from '../../state/store';
import { parseBackup, serializeBackup, transactionsToCSV } from '../../domain/backup';
import { todayISO } from '../../domain/dates';
import { applyTheme, getTheme } from '../../themes';
import { t } from '../../i18n/pt-BR';

const T = t.backup;

const REVOKE_MS = 10_000;

type Notice = { tone: 'success' | 'danger' | 'info'; text: string } | null;
interface Pending { text: string; counts: { transactions: number; categories: number; goals: number; recurring: number } }

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
}

/** Shares when the browser can, otherwise (or if sharing fails) downloads. Resolves false when the user cancelled the share. */
async function deliver(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: T.shareTitle });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
    }
  }
  download(file);
  return true;
}

function formatWhen(ms: number | null): string {
  if (ms === null) return T.never;
  return new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [wipeStep, setWipeStep] = useState<0 | 1 | 2>(0);
  const [busy, setBusy] = useState(false);
  const s = data.value.settings;

  const exportBackup = async () => {
    setBusy(true);
    try {
      const { filename, json } = serializeBackup(data.value, new Date());
      if (await deliver(new File([json], filename, { type: 'application/json' }))) {
        await updateSettings({ lastBackupAt: Date.now() });
        setNotice({ tone: 'success', text: T.exported });
      }
    } catch {
      setNotice({ tone: 'danger', text: T.exportError });
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    setBusy(true);
    try {
      const csv = transactionsToCSV(data.value);
      await deliver(new File([csv], `foxy-finances-lancamentos-${todayISO()}.csv`, { type: 'text/csv' }));
    } catch {
      setNotice({ tone: 'danger', text: T.exportError });
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    setNotice(null);
    try {
      const text = await file.text();
      const r = parseBackup(text);
      if (!r.ok) {
        setNotice({ tone: 'danger', text: T.errors[r.error] });
        return;
      }
      setPending({ text, counts: r.counts });
    } catch {
      setNotice({ tone: 'danger', text: T.errors.invalid_json });
    }
  };

  const confirmRestore = async () => {
    if (!pending) return;
    if (busy) return;
    const text = pending.text;
    setPending(null);
    setBusy(true);
    try {
      const r = await restoreFromText(text);
      if (!r.ok) {
        setNotice({ tone: 'danger', text: T.errors[r.error] });
        return;
      }
      applyTheme(getTheme(data.value.settings.themeId));
      setNotice({ tone: 'success', text: T.restored });
    } catch {
      setNotice({ tone: 'danger', text: T.restoreError });
    } finally {
      setBusy(false);
    }
  };

  const confirmWipe = async () => {
    setWipeStep(0);
    try {
      await wipeAll();
      applyTheme(getTheme('raposa'));
      setNotice({ tone: 'success', text: T.wiped });
    } catch {
      setNotice({ tone: 'danger', text: T.wipeError });
    }
  };

  const persist = s.persistGranted === true ? T.persistYes : s.persistGranted === false ? T.persistNo : T.persistUnknown;
  const c = pending?.counts;

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <Card>
        <div style={{ display: 'grid', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ color: 'var(--text-muted)' }}>{T.lastBackup}</span>
            <strong>{formatWhen(s.lastBackupAt)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ color: 'var(--text-muted)' }}>{T.storage}</span>
            <span style={{ textAlign: 'right' }}>{persist}</span>
          </div>
        </div>
      </Card>

      <Card>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 12px' }}>{T.exportHint}</p>
        <div style={{ display: 'grid', gap: '10px' }}>
          <Button block onClick={exportBackup} disabled={busy}>{T.export}</Button>
          <Button block variant="ghost" onClick={exportCsv} disabled={busy}>{T.exportCsv}</Button>
        </div>
      </Card>

      <Card>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 12px' }}>{T.restoreHint}</p>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={onFile} />
        <Button block variant="ghost" onClick={() => input.current?.click()}>{T.restore}</Button>
      </Card>

      <Button block variant="danger" onClick={() => setWipeStep(1)}>{T.wipe}</Button>

      <ConfirmDialog
        open={!!pending}
        text={c ? `${T.preview(c.transactions, c.categories, c.goals, c.recurring)} ${T.restoreConfirmText}` : ''}
        confirmLabel={T.restoreConfirm}
        onConfirm={confirmRestore}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog open={wipeStep === 1} text={T.wipeText1} confirmLabel={T.wipeContinue} onConfirm={() => setWipeStep(2)} onCancel={() => setWipeStep(0)} />
      <ConfirmDialog open={wipeStep === 2} text={T.wipeText2} confirmLabel={T.wipeFinal} onConfirm={confirmWipe} onCancel={() => setWipeStep(0)} />
    </div>
  );
}
