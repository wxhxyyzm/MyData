import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from '../../../icons';
import { useAuth } from '../../../hooks/useAuth';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { useToast } from '../../../hooks/useToast';
import { useConfirm } from '../../../components/ConfirmDialog';
import { todayStr } from '../../../lib/utils';
import { deleteNote, insertNote, updateNote } from '../api';
import { DEFAULT_TAG_COLOR, MOODS, PRESET_TAGS, TAG_COLORS } from '../presets';
import { sheetScroll, useKeyboardInset } from '../../../lib/mobile';

export default function NotesView({ notes, setNotes }) {
  const { isOwner } = useAuth();
  const isDesktop = useIsDesktop();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [addOpen, setAddOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);

  const handleAdd = async (data) => {
    if (!isOwner) { showToast('只读模式'); return; }
    const note = await insertNote(data);
    setNotes((prev) => [note, ...prev]);
    setAddOpen(false);
    showToast('已记录 ✓');
  };

  const handleEdit = async (patch) => {
    if (!isOwner || !editingNote) return;
    await updateNote(editingNote.id, patch);
    setNotes((prev) => prev.map((n) => (n.id === editingNote.id ? { ...n, ...patch } : n)));
    setEditingNote(null);
    showToast('已更新');
  };

  const handleDelete = async (id) => {
    if (!isOwner) return;
    const note = notes.find((n) => n.id === id);
    const ok = await confirm({
      title: '删除灵感',
      message: `确定删除这条灵感吗？${note?.keyword ? `（${note.keyword}）` : ''}删除后无法恢复。`,
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;
    const prev = notes;
    try {
      await deleteNote(id);
      setNotes((p) => p.filter((n) => n.id !== id));
    } catch (error) {
      setNotes(prev);
      showToast(error.message || '删除失败');
    }
  };

  const grouped = groupByDate(notes);

  return (
    <div className="animate-in">
      {isOwner && (
        <button
          type="button"
          className="w-full mb-4 flex items-center justify-center gap-1.5"
          style={{
            minHeight: isDesktop ? 46 : 50,
            fontSize: 'var(--fs-base)',
            fontWeight: 600,
            borderRadius: 14,
            border: '1.5px dashed var(--accent)',
            background: 'var(--accent-soft)',
            color: 'var(--accent)',
            cursor: 'pointer',
          }}
          onClick={() => setAddOpen(true)}
        >
          <Plus size={16} /> 新建灵感
        </button>
      )}

      {notes.length === 0 && (
        <div className="card text-center" style={{ padding: 44 }}>
          <div style={{ fontSize: 'var(--fs-emoji-xl)', marginBottom: 12 }}>💡</div>
          <div className="display font-semibold" style={{ fontSize: 'var(--fs-lg)' }}>灵感记录</div>
          <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', marginTop: 6, lineHeight: 1.6 }}>
            记录想法、感悟、灵感，随时翻看
          </div>
        </div>
      )}

      {grouped.map(({ date, items }) => (
        <div key={date} style={{ marginBottom: isDesktop ? 18 : 16 }}>
          <div
            className="label mb-2 px-1"
            style={{ color: 'var(--ink-faint)' }}
          >
            {formatGroupDate(date)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 12 : 14 }}>
            {items.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onEdit={isOwner ? setEditingNote : null}
                onDelete={isOwner ? handleDelete : null}
              />
            ))}
          </div>
        </div>
      ))}

      {addOpen && <NoteModal onConfirm={handleAdd} onCancel={() => setAddOpen(false)} />}
      {editingNote && (
        <NoteModal initial={editingNote} onConfirm={handleEdit} onCancel={() => setEditingNote(null)} />
      )}
    </div>
  );
}

function NoteCard({ note, onEdit, onDelete }) {
  const isDesktop = useIsDesktop();
  const mood = MOODS.find((m) => m.key === note.mood);
  const firstTag = note.tags?.[0];
  const tagColor = firstTag ? (TAG_COLORS[firstTag] || DEFAULT_TAG_COLOR) : null;

  const handleDelete = () => onDelete(note.id);

  const pad = isDesktop ? 16 : 18;
  const btnSize = isDesktop ? 32 : 40;

  const iconBtnBase = {
    background: 'none',
    border: 'none',
    borderRadius: 8,
    color: 'var(--ink-faint)',
    cursor: 'pointer',
    width: btnSize,
    height: btnSize,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  };

  return (
    <div
      className="card"
      style={{
        padding: pad,
        borderLeft: `3px solid ${tagColor ? tagColor.border : 'var(--accent-soft)'}`,
        background: tagColor ? tagColor.bg : undefined,
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap" style={{ minWidth: 0 }}>
          {mood && <span title={mood.label} style={{ fontSize: 'var(--fs-emoji-sm)' }}>{mood.emoji}</span>}
          {note.keyword && (
            <span className="font-semibold" style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)' }}>
              {note.keyword}
            </span>
          )}
          <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>
            {note.date}
          </span>
        </div>
        <div className="flex gap-1 shrink-0">
          {onEdit && (
            <button type="button" onClick={() => onEdit(note)} style={iconBtnBase} title="编辑">
              <Pencil size={isDesktop ? 14 : 16} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={handleDelete}
              title="删除"
              style={iconBtnBase}
            >
              <Trash2 size={isDesktop ? 14 : 16} />
            </button>
          )}
        </div>
      </div>

      <div
        className="scrollbar-hide"
        style={{
          whiteSpace: 'pre-wrap',
          color: 'var(--ink)',
          fontSize: 'var(--fs-base)',
          lineHeight: 1.65,
          maxHeight: '7rem',
          overflowY: 'auto',
        }}
      >
        {note.content}
      </div>

      {note.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5" style={{ marginTop: isDesktop ? 10 : 12 }}>
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="mono"
              style={{
                fontSize: 'var(--fs-xs)',
                padding: isDesktop ? '3px 9px' : '4px 11px',
                borderRadius: 999,
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function NoteModal({ initial, onConfirm, onCancel }) {
  const isDesktop = useIsDesktop();
  const [content, setContent] = useState(initial?.content || '');
  const [date, setDate] = useState(initial?.date || todayStr());
  const [keyword, setKeyword] = useState(initial?.keyword || '');
  const [mood, setMood] = useState(initial?.mood || null);
  const [tags, setTags] = useState(initial?.tags || []);
  const [customTag, setCustomTag] = useState('');
  // 手机端键盘弹起时把抽屉顶上去，避免输入框被键盘遮住
  const kbInset = useKeyboardInset(isDesktop);
  const maxSheetHeight = isDesktop ? '90vh' : kbInset ? `calc(90vh - ${kbInset}px)` : '90vh';

  const toggleTag = (tag) => setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  const addCustomTag = () => {
    const t = customTag.trim();
    if (t && !tags.includes(t)) setTags((prev) => [...prev, t]);
    setCustomTag('');
  };

  const handleSubmit = () => {
    if (!content.trim()) return;
    onConfirm({ content: content.trim(), date, keyword: keyword.trim() || null, mood, tags });
  };

  const labelStyle = {
    letterSpacing: '0.1em',
    color: 'var(--ink-faint)',
    display: 'block',
    marginBottom: 7,
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        alignItems: isDesktop ? 'center' : 'flex-end',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.28)',
        padding: isDesktop ? 20 : 0,
        paddingBottom: kbInset || undefined,
      }}
      onClick={onCancel}
    >
      <div
        className="card animate-in"
        style={{
          width: '100%',
          maxWidth: isDesktop ? 480 : '100%',
          padding: isDesktop ? 24 : 22,
          paddingBottom: isDesktop ? 24 : 'calc(22px + env(safe-area-inset-bottom, 0px))',
          borderRadius: isDesktop ? 20 : '20px 20px 0 0',
          maxHeight: maxSheetHeight,
          ...sheetScroll,
          boxShadow: '0 20px 70px rgba(0,0,0,0.18)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="display font-bold" style={{ fontSize: 'var(--fs-xl)' }}>
            {initial ? '编辑灵感' : '新建灵感'}
          </div>
          <button type="button" onClick={onCancel} style={{ border: 'none', background: 'transparent', padding: 6 }}>
            <X size={18} style={{ color: 'var(--ink-faint)' }} />
          </button>
        </div>

        <label className="block mb-4">
          <span className="label" style={labelStyle}>日期</span>
          <input className="input mono" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <label className="block mb-4">
          <span className="label" style={labelStyle}>关键词 · 可选</span>
          <input
            className="input"
            style={{ fontSize: 'var(--fs-input)' }}
            placeholder="一个词或短语概括这条灵感"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            maxLength={20}
          />
        </label>

        <label className="block mb-4">
          <span className="label" style={labelStyle}>内容</span>
          <textarea
            rows={5}
            placeholder="写下你的想法、感悟、灵感…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            style={{
              width: '100%',
              resize: 'vertical',
              minHeight: 120,
              border: '1.5px solid var(--line)',
              borderRadius: 12,
              padding: '11px 13px',
              fontFamily: 'var(--font-body)',
              color: 'var(--ink)',
              outline: 'none',
              background: 'transparent',
            }}
          />
        </label>

        <div className="mb-4">
          <span className="label" style={labelStyle}>心情 · 可选</span>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMood(mood === m.key ? null : m.key)}
                className="flex flex-col items-center justify-center"
                style={{
                  width: isDesktop ? 54 : 62,
                  padding: isDesktop ? '7px 4px' : '9px 4px',
                  border: `1.5px solid ${mood === m.key ? 'var(--accent)' : 'var(--line)'}`,
                  borderRadius: 11,
                  background: mood === m.key ? 'var(--accent-soft)' : 'var(--bg-card)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 'var(--fs-emoji-md)' }}>{m.emoji}</span>
                <span
                  style={{
                    fontSize: 'var(--fs-2xs)',
                    marginTop: 3,
                    color: mood === m.key ? 'var(--accent)' : 'var(--ink-faint)',
                  }}
                >
                  {m.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mb-5">
          <span className="label" style={labelStyle}>标签 · 可选</span>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {PRESET_TAGS.map((tag) => {
              const c = TAG_COLORS[tag];
              const selected = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className="mono flex items-center gap-1"
                  style={{
                    fontSize: 'var(--fs-xs)',
                    padding: isDesktop ? '5px 11px' : '7px 13px',
                    borderRadius: 999,
                    background: selected ? (c?.border || 'var(--accent)') : 'var(--bg)',
                    border: `1px solid ${selected ? (c?.border || 'var(--accent)') : 'var(--line)'}`,
                    color: selected ? 'white' : 'var(--ink-soft)',
                    cursor: 'pointer',
                    minHeight: isDesktop ? 32 : 38,
                  }}
                >
                  {!selected && c && (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: c.border,
                        flexShrink: 0,
                        display: 'inline-block',
                      }}
                    />
                  )}
                  #{tag}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <input
              className="input"
              style={{ flex: 1, fontSize: 'var(--fs-input)' }}
              placeholder="自定义标签"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomTag(); } }}
            />
            <button type="button" className="btn-ghost" style={{ minHeight: isDesktop ? 42 : 48 }} onClick={addCustomTag}>
              添加
            </button>
          </div>

          {tags.filter((t) => !PRESET_TAGS.includes(t)).length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {tags.filter((t) => !PRESET_TAGS.includes(t)).map((tag) => (
                <span
                  key={tag}
                  onClick={() => toggleTag(tag)}
                  className="mono flex items-center gap-1"
                  style={{
                    fontSize: 'var(--fs-xs)',
                    padding: isDesktop ? '5px 11px' : '7px 13px',
                    borderRadius: 999,
                    background: DEFAULT_TAG_COLOR.border,
                    color: 'white',
                    cursor: 'pointer',
                  }}
                >
                  #{tag} ×
                </span>
              ))}
            </div>
          )}

          {tags.length > 0 && (() => {
            const c = TAG_COLORS[tags[0]] || DEFAULT_TAG_COLOR;
            return (
              <div
                className="flex items-center gap-2 mt-3"
                style={{ padding: '9px 12px', borderRadius: 10, background: c.bg, borderLeft: `3px solid ${c.border}` }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.border, flexShrink: 0 }} />
                <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: c.border }}>
                  主标签：{tags[0]} · 卡片将显示此颜色
                </span>
              </div>
            );
          })()}
        </div>

        <div className="flex gap-3">
          <button type="button" className="btn-ghost" style={{ flex: 1, minHeight: isDesktop ? 46 : 50 }} onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 2, minHeight: isDesktop ? 46 : 50 }}
            disabled={!content.trim()}
            onClick={handleSubmit}
          >
            <Check size={16} /> {initial ? '保存修改' : '记录'}
          </button>
        </div>
      </div>
    </div>
  );
}

function groupByDate(notes) {
  const map = new Map();
  notes.forEach((note) => {
    if (!map.has(note.date)) map.set(note.date, []);
    map.get(note.date).push(note);
  });
  return Array.from(map.entries()).map(([date, items]) => ({ date, items }));
}

function formatGroupDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
