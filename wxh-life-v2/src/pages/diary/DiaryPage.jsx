import { useEffect, useMemo, useState } from 'react';
import AppShell from '../../components/AppShell';
import { useConfirm } from '../../components/ConfirmDialog';
import { useIsDesktop } from '../../hooks/useMediaQuery';
import { ChevronDown, ChevronUp, Pencil, Plus, Search, Trash2 } from '../../icons';
import { deleteEntry, DIARY_FIELDS, loadEntries, moodLabel, searchEntries } from './api';
import { todayStr } from '../../lib/utils';
import DiaryEditor from './DiaryEditor';
import DiaryStats from './DiaryStats';

// 本地解析 YYYY-MM-DD 为星期，避免 toDateStr/UTC 导致的偏移
function weekdayOf(dateStr) {
  const [y, m, d] = (dateStr || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][dt.getDay()];
}

function DiaryCard({ entry, isDesktop, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const structured = entry.structured || {};
  const filled = DIARY_FIELDS.filter((f) => {
    const v = (structured[f] || '').trim();
    return v && v !== '无';
  });
  const preview = filled.slice(0, 3);

  return (
    <div className="card" style={{ padding: isDesktop ? 18 : 20 }}>
      {/* 头部：日期 + 心情 + 操作 */}
      <div className="flex items-center gap-2" style={{ marginBottom: 10 }}>
        <div className="display font-bold" style={{ fontSize: 'var(--fs-lg)', color: 'var(--ink)' }}>
          {entry.entry_date}
        </div>
        <div className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>
          {weekdayOf(entry.entry_date)}
        </div>
        {entry.mood && (
          <span
            style={{
              fontSize: 'var(--fs-xs)', color: 'var(--accent)', background: 'var(--accent-soft)',
              borderRadius: 999, padding: '2px 10px', marginLeft: 2,
            }}
          >
            {moodLabel(entry.mood)}
          </span>
        )}
        <div className="flex items-center gap-1" style={{ marginLeft: 'auto' }}>
          <button
            type="button"
            onClick={() => onEdit(entry)}
            aria-label="编辑"
            style={{ border: 'none', background: 'transparent', color: 'var(--ink-faint)', cursor: 'pointer', padding: 6 }}
          >
            <Pencil size={16} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(entry)}
            aria-label="删除"
            style={{ border: 'none', background: 'transparent', color: 'var(--ink-faint)', cursor: 'pointer', padding: 6 }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* 预览 / 展开的结构化字段 */}
      {filled.length === 0 ? (
        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)' }}>（暂无结构化记录）</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 6 : 8 }}>
          {(expanded ? filled : preview).map((field) => (
            <div key={field} className="flex gap-2">
              <span className="mono shrink-0" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', minWidth: 56, paddingTop: 2 }}>
                {field}
              </span>
              <span style={{ flex: 1, fontSize: 'var(--fs-base)', color: 'var(--ink)', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                {String(structured[field] || '').trim()}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 展开 / 收起 */}
      {filled.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1"
          style={{ marginTop: 10, border: 'none', background: 'transparent', color: 'var(--accent)', cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: 600, padding: 0 }}
        >
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          {expanded ? '收起' : `展开全部 ${filled.length} 项`}
        </button>
      )}

      {/* 原文（默认不显示） */}
      <div style={{ marginTop: filled.length > 3 && expanded ? 10 : 12, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
        <button
          type="button"
          onClick={() => setShowRaw((v) => !v)}
          className="flex items-center gap-1"
          style={{ border: 'none', background: 'transparent', color: 'var(--ink-faint)', cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: 600, padding: 0 }}
        >
          {showRaw ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          {showRaw ? '隐藏原文' : '查看原文'}
        </button>
        {showRaw && (
          <pre
            style={{
              whiteSpace: 'pre-wrap', wordBreak: 'break-word', marginTop: 8,
              fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)', lineHeight: 1.6,
              background: 'var(--bg)', borderRadius: 10, padding: 12, marginBottom: 0,
            }}
          >
            {entry.raw_text}
          </pre>
        )}
      </div>
    </div>
  );
}

export default function DiaryPage() {
  const isDesktop = useIsDesktop();
  const confirm = useConfirm();

  const [entries, setEntries] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState('list');

  const reload = async () => {
    try {
      const data = await loadEntries();
      setEntries(data);
      setError('');
    } catch (e) {
      console.error('[diary] 加载失败:', e);
      setError(e?.message || '日记加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, []);

  const filtered = useMemo(() => searchEntries(entries, query), [entries, query]);

  // 今天已有的那篇。点「写日记」时复用它，否则同一天会 insert 出第二条，
  // 列表出现重复，大厅的「已记录 N 天」也会虚高。
  const todayEntry = useMemo(
    () => entries.find((e) => e.entry_date === todayStr()) || null,
    [entries],
  );

  const handleDelete = async (entry) => {
    const ok = await confirm({
      title: '删除这篇日记？',
      message: `${entry.entry_date} 的日记删除后无法恢复。`,
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteEntry(entry.id);
      setEntries((prev) => prev.filter((e) => e.id !== entry.id));
    } catch (e) {
      console.error('[diary] 删除失败:', e);
      setError(e?.message || '删除失败');
    }
  };

  const handleSaved = (saved) => {
    setEditorOpen(false);
    setEditing(null);
    reload();
  };

  return (
    <AppShell room="diary" title="书房" emoji="📚" maxWidth={isDesktop ? 'var(--content-max)' : 520}>
      {/* Tab 切换：记录 / 统计 */}
      <div
        className="flex items-center gap-1 mb-4"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--line)', borderRadius: 12, padding: 4, width: 'fit-content' }}
      >
        {[
          { id: 'list', label: '记录' },
          { id: 'stats', label: '统计' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              border: 'none',
              borderRadius: 9,
              padding: isDesktop ? '8px 18px' : '9px 20px',
              fontSize: 'var(--fs-base)',
              fontWeight: 600,
              cursor: 'pointer',
              background: tab === t.id ? 'var(--accent)' : 'transparent',
              color: tab === t.id ? 'white' : 'var(--ink-soft)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'list' ? (
        <>
          {/* 搜索 + 写日记 */}
          <div className="flex items-center gap-2 mb-4">
            <div
              className="flex items-center gap-2 flex-1"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--line)', borderRadius: 14, padding: '0 14px' }}
            >
              <Search size={18} style={{ color: 'var(--ink-faint)', flexShrink: 0 }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索关键词，定位某一天的日记"
                style={{
                  flex: 1, border: 'none', background: 'transparent', outline: 'none',
                  fontFamily: 'var(--font-body)', fontSize: 'var(--fs-input)', color: 'var(--ink)', padding: '12px 0',
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => { setEditing(todayEntry ?? null); setEditorOpen(true); }}
              className="btn-primary flex items-center gap-1.5"
              style={{ padding: isDesktop ? '12px 18px' : '12px 16px', fontSize: 'var(--fs-base)', minHeight: 0 }}
            >
              <Plus size={18} /> {todayEntry ? '续写今天' : '写日记'}
            </button>
          </div>

          {/* 列表 */}
          {loading ? (
            <div className="card skeleton" style={{ height: 120, borderRadius: 18 }} />
          ) : error ? (
            <div className="card" style={{ padding: isDesktop ? 20 : 22, color: '#dc2626' }}>{error}</div>
          ) : filtered.length === 0 ? (
            <div className="card" style={{ padding: isDesktop ? 28 : 30, textAlign: 'center' }}>
              <div style={{ fontSize: 'var(--fs-emoji-xl)', lineHeight: 1 }}>📚</div>
              <div className="display font-bold mt-2" style={{ fontSize: 'var(--fs-lg)', color: 'var(--ink)' }}>
                {query ? '没有匹配的日记' : '还没有记录'}
              </div>
              <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', marginTop: 6 }}>
                {query ? '换个关键词试试' : '点右上角「写日记」，把今天的事记下来'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 16 : 14 }}>
              {filtered.map((entry) => (
                <DiaryCard key={entry.id} entry={entry} isDesktop={isDesktop} onEdit={(e) => { setEditing(e); setEditorOpen(true); }} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </>
      ) : (
        <DiaryStats entries={entries} isDesktop={isDesktop} />
      )}

      {editorOpen && (
        <DiaryEditor initial={editing} entries={entries} onClose={() => { setEditorOpen(false); setEditing(null); }} onSaved={handleSaved} />
      )}
    </AppShell>
  );
}
