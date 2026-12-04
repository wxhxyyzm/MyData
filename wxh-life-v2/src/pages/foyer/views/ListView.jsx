import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import LoadingScreen from '../../../components/LoadingScreen';
import { ArrowRight, Check, CheckCircle2, Plus, Trash2 } from '../../../icons';
import { useAuth } from '../../../hooks/useAuth';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { useToast } from '../../../hooks/useToast';
import { useConfirm } from '../../../components/ConfirmDialog';
import {
  batchDeleteTodos, batchMoveTodos, batchUpdateTodos, deleteTodo, insertTodo, loadTodos, updateTodo,
} from '../api';

export default function ListView({ lists }) {
  const { listId } = useParams();
  const isDesktop = useIsDesktop();
  const { isOwner } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [selectMode, setSelectMode] = useState(false);
  const inputRef = useRef(null);

  const list = lists.find((l) => String(l.id) === String(listId));
  const otherLists = lists.filter((l) => String(l.id) !== String(listId));

  useEffect(() => {
    setLoading(true);
    setSelected(new Set());
    setSelectMode(false);
    loadTodos(listId).then(setTodos).finally(() => setLoading(false));
  }, [listId]);

  if (loading) return <LoadingScreen type="detail" isDesktop={isDesktop} />;

  const pending = todos.filter((t) => !t.done);
  const done = todos.filter((t) => t.done);

  const handleAdd = async () => {
    const t = text.trim();
    if (!t || !isOwner) return;
    setText('');
    const todo = await insertTodo(listId, t);
    setTodos((prev) => [...prev, todo]);
  };

  const handleToggle = async (todo) => {
    if (!isOwner) return;
    const patch = { done: !todo.done };
    setTodos((prev) => prev.map((t) => (t.id === todo.id ? { ...t, ...patch } : t)));
    try {
      await updateTodo(todo.id, patch);
    } catch (error) {
      setTodos((prev) => prev.map((t) => (t.id === todo.id ? { ...t, done: !patch.done } : t)));
      showToast(error.message);
    }
  };

  const handleDelete = async (id) => {
    if (!isOwner) return;
    const todo = todos.find((t) => t.id === id);
    const ok = await confirm({
      title: '删除待办',
      message: `确定删除「${todo?.text || ''}」吗？删除后无法恢复。`,
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;
    const prev = todos;
    setTodos((cur) => cur.filter((t) => t.id !== id));
    try {
      await deleteTodo(id);
    } catch (error) {
      setTodos(prev);
      showToast(error.message);
    }
  };

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const selectedIds = [...selected];

  const handleBatchComplete = async (value) => {
    const prev = todos;
    setTodos((cur) => cur.map((t) => (selected.has(t.id) ? { ...t, done: value } : t)));
    try {
      await batchUpdateTodos(selectedIds, { done: value });
      showToast(`${selectedIds.length} 项已${value ? '完成' : '恢复'}`);
      exitSelectMode();
    } catch (error) {
      setTodos(prev);
      showToast(error.message);
    }
  };

  const handleBatchDelete = async () => {
    const ok = await confirm({
      title: '批量删除待办',
      message: `确定删除选中的 ${selectedIds.length} 项待办吗？删除后无法恢复。`,
      confirmText: `删除 ${selectedIds.length} 项`,
      danger: true,
    });
    if (!ok) return;
    const prev = todos;
    setTodos((cur) => cur.filter((t) => !selected.has(t.id)));
    try {
      await batchDeleteTodos(selectedIds);
      showToast(`已删除 ${selectedIds.length} 项`);
      exitSelectMode();
    } catch (error) {
      setTodos(prev);
      showToast(error.message);
    }
  };

  const handleBatchMove = async (targetListId) => {
    const prev = todos;
    setTodos((cur) => cur.filter((t) => !selected.has(t.id)));
    try {
      await batchMoveTodos(selectedIds, targetListId);
      showToast(`已移动 ${selectedIds.length} 项`);
      exitSelectMode();
    } catch (error) {
      setTodos(prev);
      showToast(error.message);
    }
  };

  return (
    <div className="animate-in">
      {/* 清单头部 */}
      <div className="card mb-4" style={{ padding: isDesktop ? 18 : 20, background: 'var(--accent-soft)', border: '1.5px solid var(--line)' }}>
        <div className="flex items-center gap-3">
          <span style={{ fontSize: 'var(--fs-emoji-lg)' }}>{list?.emoji || '📋'}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="font-bold truncate" style={{ fontSize: 'var(--fs-lg)' }}>{list?.title || '清单'}</div>
            <div className="mono mt-0.5" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>
              {pending.length} 项待完成 · {done.length} 项已完成
            </div>
          </div>
          {isOwner && todos.length > 0 && (
            <button
              type="button"
              onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
              className="mono"
              style={{
                border: `1.5px solid ${selectMode ? 'var(--accent)' : 'var(--line)'}`,
                background: selectMode ? 'var(--accent)' : 'var(--bg-card)',
                color: selectMode ? 'white' : 'var(--ink-soft)',
                borderRadius: 10,
                padding: isDesktop ? '8px 12px' : '10px 14px',
                fontSize: 'var(--fs-xs)',
                minHeight: isDesktop ? 38 : 44,
                flexShrink: 0,
              }}
            >
              {selectMode ? '取消' : '批量'}
            </button>
          )}
        </div>
      </div>

      {/* 快速添加 */}
      {isOwner && !selectMode && (
        <div className="card flex items-center gap-2 mb-4" style={{ padding: isDesktop ? 12 : 14 }}>
          <input
            ref={inputRef}
            placeholder="添加事项…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              outline: 'none',
              fontSize: 'var(--fs-input)',
              fontFamily: 'var(--font-body)',
              color: 'var(--ink)',
              minWidth: 0,
            }}
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!text.trim()}
            style={{
              background: text.trim() ? 'var(--accent)' : 'var(--line)',
              border: 'none',
              borderRadius: 10,
              color: text.trim() ? 'white' : 'var(--ink-faint)',
              cursor: text.trim() ? 'pointer' : 'default',
              padding: isDesktop ? '9px 15px' : '11px 17px',
              fontSize: 'var(--fs-base)',
              fontFamily: 'var(--font-body)',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              minHeight: isDesktop ? 42 : 48,
              flexShrink: 0,
            }}
          >
            <Plus size={15} /> 添加
          </button>
        </div>
      )}

      {/* 批量操作条 */}
      {selectMode && selectedIds.length > 0 && (
        <div
          className="card mb-4 flex items-center gap-2 flex-wrap"
          style={{
            padding: isDesktop ? 12 : 14,
            background: 'var(--accent-soft)',
            border: '1.5px solid var(--accent)',
          }}
        >
          <span className="mono" style={{ fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--accent)' }}>
            已选 {selectedIds.length} 项
          </span>
          <div className="flex gap-2 flex-wrap" style={{ marginLeft: 'auto' }}>
            <BatchBtn icon={CheckCircle2} onClick={() => handleBatchComplete(true)}>完成</BatchBtn>
            <BatchBtn icon={RotateIcon} onClick={() => handleBatchComplete(false)}>恢复</BatchBtn>
            {otherLists.length > 0 && (
              <select
                onChange={(e) => { if (e.target.value) handleBatchMove(e.target.value); e.target.value = ''; }}
                defaultValue=""
                className="mono"
                style={{
                  border: '1px solid var(--line)',
                  background: 'var(--bg-card)',
                  borderRadius: 9,
                  padding: isDesktop ? '8px 10px' : '10px 12px',
                  fontSize: 'var(--fs-input)',
                  color: 'var(--ink)',
                  minHeight: isDesktop ? 42 : 48,
                }}
              >
                <option value="">移动到…</option>
                {otherLists.map((l) => (
                  <option key={l.id} value={l.id}>{l.emoji} {l.title}</option>
                ))}
              </select>
            )}
            <BatchBtn icon={Trash2} danger onClick={handleBatchDelete}>删除</BatchBtn>
          </div>
        </div>
      )}

      {selectMode && selectedIds.length === 0 && (
        <div className="mono mb-4 px-1" style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)' }}>
          点选事项后可批量操作
        </div>
      )}

      {pending.length === 0 && done.length === 0 && (
        <div className="text-center" style={{ padding: '36px 0', fontSize: 'var(--fs-base)', color: 'var(--ink-faint)' }}>
          还没有事项，添加第一条吧
        </div>
      )}

      {pending.length > 0 && (
        <div className="card overflow-hidden mb-4">
          {pending.map((todo, i) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              isLast={i === pending.length - 1}
              onToggle={handleToggle}
              onDelete={isOwner ? handleDelete : null}
              selectMode={selectMode}
              selected={selected.has(todo.id)}
              onSelect={() => toggleSelect(todo.id)}
            />
          ))}
        </div>
      )}

      {done.length > 0 && (
        <details open={pending.length === 0}>
          <summary
            className="mono cursor-pointer py-1 mb-2"
            style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', listStyle: 'none' }}
          >
            ▸ 已完成 · {done.length}
          </summary>
          <div className="card overflow-hidden">
            {done.map((todo, i) => (
              <TodoRow
                key={todo.id}
                todo={todo}
                isLast={i === done.length - 1}
                onToggle={handleToggle}
                onDelete={isOwner ? handleDelete : null}
                selectMode={selectMode}
                selected={selected.has(todo.id)}
                onSelect={() => toggleSelect(todo.id)}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function BatchBtn({ icon: Icon, children, onClick, danger }) {
  const isDesktop = useIsDesktop();
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1"
      style={{
        border: `1.5px solid ${danger ? '#dc2626' : 'var(--line)'}`,
        background: 'var(--bg-card)',
        color: danger ? '#dc2626' : 'var(--ink)',
        borderRadius: 9,
        padding: isDesktop ? '8px 12px' : '10px 14px',
        fontSize: 'var(--fs-sm)',
        fontWeight: 600,
        minHeight: isDesktop ? 42 : 48,
      }}
    >
      <Icon size={15} />
      {children}
    </button>
  );
}

/** 「恢复」图标复用 RotateCcw 的语义，这里单独起个别名便于阅读 */
function RotateIcon(props) {
  return <ArrowRight {...props} style={{ transform: 'rotate(180deg)' }} />;
}

function TodoRow({ todo, isLast, onToggle, onDelete, selectMode, selected, onSelect }) {
  const isDesktop = useIsDesktop();
  const pad = isDesktop ? '12px 16px' : '15px 18px';

  const handleDelete = () => onDelete(todo.id);

  return (
    <div
      className="flex items-center gap-3"
      style={{
        padding: pad,
        borderBottom: isLast ? 'none' : '1px solid var(--line)',
        background: selected ? 'var(--accent-soft)' : 'transparent',
        minHeight: isDesktop ? 46 : 56,
        cursor: selectMode ? 'pointer' : 'default',
      }}
      onClick={selectMode ? onSelect : undefined}
    >
      {selectMode && (
        <div
          style={{
            width: isDesktop ? 20 : 24,
            height: isDesktop ? 20 : 24,
            borderRadius: 6,
            border: `2px solid ${selected ? 'var(--accent)' : 'var(--line)'}`,
            background: selected ? 'var(--accent)' : 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {selected && <Check size={13} style={{ color: 'white' }} />}
        </div>
      )}

      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onToggle(todo); }}
        style={{
          width: isDesktop ? 22 : 26,
          height: isDesktop ? 22 : 26,
          borderRadius: 7,
          border: `2px solid ${todo.done ? 'var(--accent)' : 'var(--line)'}`,
          background: todo.done ? 'var(--accent)' : 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          flexShrink: 0,
          transition: 'all 0.15s ease',
        }}
      >
        {todo.done && <Check size={isDesktop ? 13 : 15} style={{ color: 'white' }} />}
      </button>

      <span
        style={{
          flex: 1,
          fontSize: 'var(--fs-base)',
          color: todo.done ? 'var(--ink-faint)' : 'var(--ink)',
          textDecoration: todo.done ? 'line-through' : 'none',
          minWidth: 0,
        }}
      >
        {todo.text}
      </span>

      {onDelete && !selectMode && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); handleDelete(); }}
          title="删除"
          style={{
            background: 'none',
            border: 'none',
            borderRadius: 7,
            color: 'var(--ink-faint)',
            cursor: 'pointer',
            width: isDesktop ? 32 : 40,
            height: isDesktop ? 32 : 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Trash2 size={isDesktop ? 13 : 15} />
        </button>
      )}
    </div>
  );
}
