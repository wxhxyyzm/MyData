import { useRef, useState } from 'react';
import { Check, Download, Loader2, ShieldCheck, Trash2, X } from '../icons';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { useToast } from '../hooks/useToast';
import { BACKUP_TABLES, downloadBackup, readJsonFile, restoreFromSnapshot } from '../lib/backup';
import { sheetScroll } from '../lib/mobile';

export default function BackupSheet({ onClose }) {
  const { showToast } = useToast();
  const isDesktop = useIsDesktop();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(null); // 'export' | 'import' | null
  const [progress, setProgress] = useState(null);
  const [pendingSnapshot, setPendingSnapshot] = useState(null);

  const handleExport = async () => {
    if (busy) return;
    setBusy('export');
    try {
      const snapshot = await downloadBackup();
      const total = Object.values(snapshot.counts).reduce((sum, count) => sum + count, 0);
      if (snapshot.errors?.length) {
        showToast(`已导出 ${total} 条（部分表失败）`);
      } else {
        showToast(`已导出 ${total} 条数据`);
      }
    } catch (error) {
      showToast(`导出失败：${error.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handlePickFile = () => fileRef.current?.click();

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const snapshot = await readJsonFile(file);
      if (!snapshot?.tables) throw new Error('文件缺少 tables 字段，可能不是本工作台的备份');
      setPendingSnapshot({ snapshot, fileName: file.name });
    } catch (error) {
      showToast(error.message);
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingSnapshot) return;
    setBusy('import');
    setProgress({ label: '准备中', done: 0, total: 1 });
    try {
      const summary = await restoreFromSnapshot(pendingSnapshot.snapshot, (p) => setProgress(p));
      if (summary.skipped.length > 0) {
        showToast(`恢复 ${summary.inserted} 条，${summary.skipped.length} 张表跳过`);
      } else {
        showToast(`已恢复 ${summary.inserted} 条数据`);
      }
      setPendingSnapshot(null);
    } catch (error) {
      showToast(`恢复失败：${error.message}`);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const totalRecords = pendingSnapshot
    ? Object.values(pendingSnapshot.snapshot.tables).reduce(
        (sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0),
        0,
      )
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/25"
      style={{ padding: isDesktop ? 16 : 0 }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md animate-in"
        style={{
          background: 'var(--bg-card)',
          border: isDesktop ? '1px solid var(--line)' : 'none',
          borderRadius: isDesktop ? '20px' : '20px 20px 0 0',
          boxShadow: isDesktop ? '0 20px 70px rgba(0,0,0,0.18)' : '0 -8px 40px rgba(0,0,0,0.12)',
          maxHeight: isDesktop ? '88vh' : '92vh',
          ...sheetScroll,
          padding: isDesktop ? 20 : '18px 18px calc(18px + env(safe-area-inset-bottom, 0px))',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {!isDesktop && (
          <div style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--line)', margin: '0 auto 14px' }} aria-hidden />
        )}

        <div className="flex items-start justify-between mb-4">
          <div style={{ minWidth: 0 }}>
            <div className="display font-bold" style={{ fontSize: 'var(--fs-xl)' }}>数据备份</div>
            <div className="mono mt-1" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>
              导出快照 · 导入恢复
            </div>
          </div>
          <button className="btn-ghost min-h-0 rounded-full p-2" onClick={onClose} style={{ minWidth: 44, minHeight: 44 }}>
            <X size={15} />
          </button>
        </div>

        {!pendingSnapshot && (
          <>
            <div className="card p-3 mb-4" style={{ background: 'var(--accent-soft)', border: '1px solid var(--line)' }}>
              <div className="flex items-start gap-2">
                <ShieldCheck size={isDesktop ? 15 : 17} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)', lineHeight: 1.7 }}>
                  数据存放在云端数据库。建议定期导出 JSON 快照保存在本地，作为误删时的兜底。
                </div>
              </div>
            </div>

            <div className="mb-3">
              <div className="label mb-2" style={{ color: 'var(--ink-faint)' }}>
                备份覆盖范围
              </div>
              <div className="grid grid-cols-2" style={{ columnGap: 12, rowGap: isDesktop ? 6 : 9 }}>
                {BACKUP_TABLES.map((item) => (
                  <div key={item.table} className="flex items-center gap-1.5" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}>
                    <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--line)', flexShrink: 0 }} />
                    {item.label}
                  </div>
                ))}
              </div>
            </div>

            <button
              className="btn-primary w-full mb-3"
              onClick={handleExport}
              disabled={!!busy}
              style={{ minHeight: isDesktop ? 46 : 52 }}
            >
              {busy === 'export' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              {busy === 'export' ? '正在打包…' : '导出 JSON 备份'}
            </button>

            <button
              className="btn-ghost w-full"
              onClick={handlePickFile}
              disabled={!!busy}
              style={{ minHeight: isDesktop ? 46 : 52 }}
            >
              <Trash2 size={16} style={{ transform: 'rotate(180deg)' }} />
              从备份文件恢复
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFile}
              style={{ display: 'none' }}
            />
          </>
        )}

        {pendingSnapshot && (
          <>
            <div className="mb-4">
              <div className="label mb-2" style={{ color: 'var(--ink-faint)' }}>
                待恢复文件
              </div>
              <div className="card" style={{ padding: isDesktop ? 12 : 14 }}>
                <div className="font-semibold truncate" style={{ fontSize: 'var(--fs-base)' }}>{pendingSnapshot.fileName}</div>
                <div className="mono mt-1" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}>
                  共 {totalRecords} 条记录
                  {pendingSnapshot.snapshot.exportedAt
                    ? ` · 导出于 ${String(pendingSnapshot.snapshot.exportedAt).slice(0, 10)}`
                    : ''}
                </div>
              </div>
            </div>

            <div className="mb-4 rounded-xl" style={{ background: '#fee2e2', color: '#b91c1c', fontSize: 'var(--fs-xs)', lineHeight: 1.7, padding: isDesktop ? '8px 12px' : '10px 14px' }}>
              恢复按记录 ID 合并：已存在的记录会被覆盖，不会清空现有数据。请确认文件来源可靠。
            </div>

            {progress && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}>{progress.label}</span>
                  <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>{progress.done}/{progress.total}</span>
                </div>
                <div style={{ height: 5, background: 'var(--line)', borderRadius: 3, overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                      background: 'var(--accent)',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button
                className="btn-ghost flex-1"
                onClick={() => setPendingSnapshot(null)}
                disabled={busy === 'import'}
                style={{ minHeight: isDesktop ? 46 : 52 }}
              >
                重新选择
              </button>
              <button
                className="btn-primary flex-[2]"
                onClick={handleConfirmImport}
                disabled={busy === 'import'}
                style={{ minHeight: isDesktop ? 46 : 52 }}
              >
                {busy === 'import' ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                {busy === 'import' ? '恢复中…' : '确认恢复'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
