import { useMemo, useState } from 'react';
import EditEntryModal from '../components/EditEntryModal';
import LogItem from '../components/LogItem';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { Dumbbell, Heart, Search, X } from '../../../icons';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

// ─────────────────────────────────────────────────────────────
// 训练历史
// 支持关键词搜索、类型筛选、日期倒序分组。
// ─────────────────────────────────────────────────────────────

export default function LogView({ entries, custom, onDelete, onUpdate }) {
  const isDesktop = useIsDesktop();
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter !== 'all' && entry.type !== filter) return false;
      if (!keyword) return true;
      const haystack = [entry.name, entry.note, entry.location, entry.date].join(' ').toLowerCase();
      return haystack.includes(keyword);
    });
  }, [entries, filter, query]);

  const groups = useMemo(() => {
    const map = {};
    filtered.forEach((entry) => {
      const key = entry.date || '未知日期';
      (map[key] = map[key] || []).push(entry);
    });
    return Object.entries(map).sort(([a], [b]) => String(b).localeCompare(String(a)));
  }, [filtered]);

  const totalCount = filtered.length;

  return (
    <section className="animate-in">
      {/* 搜索框 */}
      <div style={{ position: 'relative', marginBottom: 12 }}>
        <Search
          size={17}
          style={{
            position: 'absolute',
            left: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--ink-faint)',
            pointerEvents: 'none',
          }}
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索动作、笔记、地点…"
          style={{
            width: '100%',
            padding: isDesktop ? '11px 40px' : '13px 42px',
            fontSize: 'var(--fs-input)',
            borderRadius: 13,
            border: '1px solid var(--line)',
            background: 'var(--bg-card)',
            color: 'var(--ink)',
            outline: 'none',
            fontFamily: 'var(--font-body)',
          }}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            style={{
              position: 'absolute',
              right: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              border: 'none',
              background: 'transparent',
              padding: 6,
              display: 'flex',
            }}
          >
            <X size={16} style={{ color: 'var(--ink-faint)' }} />
          </button>
        )}
      </div>

      {/* 类型筛选 */}
      <div className="flex gap-2 mb-4" style={{ overflowX: 'auto' }}>
        {[
          { id: 'all', label: '全部', Icon: null },
          { id: 'cardio', label: '有氧', Icon: Heart },
          { id: 'strength', label: '无氧', Icon: Dumbbell },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className="flex items-center gap-1.5 shrink-0"
            style={{
              padding: isDesktop ? '9px 16px' : '11px 18px',
              borderRadius: 11,
              border: `1.5px solid ${filter === id ? 'var(--accent)' : 'var(--line)'}`,
              background: filter === id ? 'var(--accent-soft)' : 'var(--bg-card)',
              color: filter === id ? 'var(--accent)' : 'var(--ink-soft)',
              fontSize: 'var(--fs-sm)',
              fontWeight: filter === id ? 700 : 500,
              minHeight: isDesktop ? 40 : 46,
            }}
          >
            {Icon && <Icon size={15} />}
            {label}
          </button>
        ))}
        <span
          className="mono flex items-center shrink-0"
          style={{ marginLeft: 'auto', fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', paddingLeft: 12 }}
        >
          {totalCount} 条
        </span>
      </div>

      {groups.length === 0 ? (
        <EmptyState hasQuery={!!query.trim()} />
      ) : (
        groups.map(([date, items]) => (
          <div key={date} style={{ marginBottom: isDesktop ? 18 : 16 }}>
            <div
              className="label mb-2 px-1"
              style={{ color: 'var(--ink-faint)' }}
            >
              {formatDateDisplay(date)} · {items.length} 条
            </div>
            <div className="card overflow-hidden">
              {items.map((entry) => (
                <LogItem key={entry.id} entry={entry} onDelete={onDelete} onEdit={setEditing} />
              ))}
            </div>
          </div>
        ))
      )}

      {editing && (
        <EditEntryModal
          entry={editing}
          custom={custom}
          onClose={() => setEditing(null)}
          onSave={(next) => { onUpdate(next); setEditing(null); }}
        />
      )}
    </section>
  );
}

function EmptyState({ hasQuery }) {
  return (
    <div className="card text-center" style={{ padding: 44 }}>
      <div style={{ fontSize: 'var(--fs-emoji-xl)', marginBottom: 12 }}>{hasQuery ? '🔍' : '📭'}</div>
      <div className="display font-semibold" style={{ fontSize: 'var(--fs-lg)' }}>
        {hasQuery ? '没有匹配的记录' : '还没有记录'}
      </div>
      <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)', marginTop: 6 }}>
        {hasQuery ? '换个关键词试试' : '去「记录」页添加第一次训练'}
      </div>
    </div>
  );
}

function formatDateDisplay(dateStr) {
  if (dateStr === '未知日期') return dateStr;
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return `${date.getMonth() + 1}月${date.getDate()}日 ${WEEKDAYS[date.getDay()]}`;
}
