import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Plus, Trash2 } from '../icons';
import { useConfirm } from './ConfirmDialog';
import { useIsDesktop } from '../hooks/useMediaQuery';
import {
  deleteTodo,
  insertTodo,
  loadLists,
  loadTodos,
  updateTodo,
} from '../pages/foyer/api';

// 常驻清单名：只有名为「今日待办」的清单进大厅，其余清单不展示
const RESIDENT_TITLE = '今日待办';

// 待办排序：未完成在前，已完成沉底；同状态按排序号→创建时间
function sortTodos(arr) {
  return arr.slice().sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const byOrder = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    if (byOrder !== 0) return byOrder;
    return String(a.created_at || '').localeCompare(String(b.created_at || ''));
  });
}

/**
 * 大厅的常驻待办区块。
 * 只展示玄关里名为「待办事项」的常驻清单，其余清单的待办一律不进大厅；
 * 新增项写入该清单，完整管理（拖拽 / 置顶 / 归档 / 其它清单）仍在玄关。
 * 删除统一走全局确认弹窗。
 */
export default function TodoSection() {
  const isDesktop = useIsDesktop();
  const confirm = useConfirm();

  const [residentList, setResidentList] = useState(null); // 命中的常驻清单对象（null=未找到）
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  const reload = useCallback(async () => {
    try {
      const lists = await loadLists({ includeArchived: false });
      const found =
        lists.find((l) => (l.title || '').trim() === RESIDENT_TITLE) ||
        lists.find((l) => (l.title || '').includes(RESIDENT_TITLE)) ||
        null;
      setResidentList(found);
      if (!found) {
        setItems([]);
        setError(false);
        return;
      }
      const ts = await loadTodos(found.id);
      setItems(sortTodos(ts));
      setError(false);
    } catch (err) {
      console.error('[todo-section] 加载失败:', err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const toggle = async (todo) => {
    const next = !todo.done;
    setItems((prev) => sortTodos(prev.map((t) => (t.id === todo.id ? { ...t, done: next } : t))));
    try {
      await updateTodo(todo.id, { done: next });
    } catch (err) {
      console.error('[todo-section] 勾选失败:', err);
      reload();
    }
  };

  const addItem = async () => {
    const text = draft.trim();
    if (!text || !residentList) return;
    try {
      const created = await insertTodo(residentList.id, text);
      setDraft('');
      setAdding(false);
      setItems((prev) => sortTodos([...prev, { ...created, done: false }]));
    } catch (err) {
      console.error('[todo-section] 添加失败:', err);
      reload();
    }
  };

  const remove = async (todo) => {
    const ok = await confirm({
      title: '删除这条待办？',
      message: `「${todo.text}」删除后无法恢复。`,
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;
    setItems((prev) => prev.filter((t) => t.id !== todo.id));
    try {
      await deleteTodo(todo.id);
    } catch (err) {
      console.error('[todo-section] 删除失败:', err);
      reload();
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: isDesktop ? 20 : 22 }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="skeleton"
            style={{ height: isDesktop ? 44 : 54, borderRadius: 12, marginBottom: i < 2 ? 12 : 0 }}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="card flex items-center gap-3" style={{ padding: isDesktop ? 18 : 20 }}>
        <AlertTriangle size={isDesktop ? 18 : 20} style={{ color: '#dc2626', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="font-semibold" style={{ fontSize: 'var(--fs-base)', color: 'var(--ink)' }}>
            待办加载失败
          </div>
          <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', marginTop: 2 }}>
            云端暂时不可用，点右边重试
          </div>
        </div>
        <button
          type="button"
          onClick={reload}
          style={{
            flexShrink: 0,
            border: 'none',
            borderRadius: 10,
            background: 'var(--accent)',
            color: 'white',
            fontWeight: 600,
            padding: isDesktop ? '9px 16px' : '11px 18px',
            fontSize: 'var(--fs-sm)',
            cursor: 'pointer',
            minHeight: isDesktop ? 40 : 46,
          }}
        >
          重试
        </button>
      </div>
    );
  }

  if (!residentList) {
    return (
      <div className="card" style={{ padding: isDesktop ? 24 : 26, textAlign: 'center' }}>
        <div style={{ fontSize: 'var(--fs-emoji-xl)', lineHeight: 1 }}>📋</div>
        <div className="display font-bold mt-2" style={{ fontSize: 'var(--fs-lg)', color: 'var(--ink)' }}>
          没找到「{RESIDENT_TITLE}」清单
        </div>
        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', marginTop: 6 }}>
          常驻待办只展示名为「{RESIDENT_TITLE}」的清单。去玄关确认清单名称，或把它改名成这个。
        </div>
        <Link to="/foyer" className="btn-primary mt-4" style={{ display: 'inline-flex', textDecoration: 'none' }}>
          前往玄关
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="card" style={{ padding: isDesktop ? 24 : 26, textAlign: 'center' }}>
        <div style={{ fontSize: 'var(--fs-emoji-xl)', lineHeight: 1 }}>
          {residentList.emoji || '📋'}
        </div>
        <div className="display font-bold mt-2" style={{ fontSize: 'var(--fs-lg)', color: 'var(--ink)' }}>
          「{RESIDENT_TITLE}」还没有待办
        </div>
        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', marginTop: 6 }}>
          在下面加一条，或去玄关管理
        </div>
        <Link to="/foyer" className="btn-primary mt-4" style={{ display: 'inline-flex', textDecoration: 'none' }}>
          前往玄关
        </Link>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: isDesktop ? '8px 18px' : '8px 20px' }}>
      {items.map((todo, index) => (
        <div
          key={todo.id}
          className="flex items-center gap-2.5"
          style={{
            padding: isDesktop ? '11px 0' : '14px 0',
            borderTop: index === 0 ? 'none' : '1px solid var(--line)',
          }}
        >
          <button
            type="button"
            onClick={() => toggle(todo)}
            aria-label={todo.done ? '标记为未完成' : '标记为完成'}
            style={{
              width: isDesktop ? 21 : 24,
              height: isDesktop ? 21 : 24,
              borderRadius: 7,
              flexShrink: 0,
              border: todo.done ? 'none' : '2px solid var(--line)',
              background: todo.done ? 'var(--accent)' : 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'background var(--duration-fast) var(--ease)',
            }}
          >
            {todo.done && <Check size={isDesktop ? 13 : 15} color="white" strokeWidth={3} />}
          </button>
          <span style={{ fontSize: 'var(--fs-base)', flexShrink: 0, opacity: 0.55 }} aria-hidden>
            {residentList.emoji || '📋'}
          </span>
          <span
            className="flex-1"
            style={{
              fontSize: 'var(--fs-base)',
              color: todo.done ? 'var(--ink-faint)' : 'var(--ink)',
              textDecoration: todo.done ? 'line-through' : 'none',
              minWidth: 0,
            }}
          >
            {todo.text}
          </span>
          <button
            type="button"
            onClick={() => remove(todo)}
            aria-label="删除待办"
            style={{
              flexShrink: 0,
              border: 'none',
              background: 'transparent',
              color: 'var(--ink-faint)',
              cursor: 'pointer',
              padding: 4,
              opacity: 0.4,
              transition: 'opacity var(--duration-fast) var(--ease), color var(--duration-fast) var(--ease)',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.9'; e.currentTarget.style.color = '#dc2626'; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.4'; e.currentTarget.style.color = 'var(--ink-faint)'; }}
          >
            <Trash2 size={isDesktop ? 15 : 17} />
          </button>
        </div>
      ))}

      {/* 添加行 */}
      {adding ? (
        <div className="flex items-center gap-2" style={{ borderTop: '1px solid var(--line)', padding: isDesktop ? '12px 0' : '14px 0' }}>
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addItem();
              else if (e.key === 'Escape') { setAdding(false); setDraft(''); }
            }}
            onBlur={() => { if (!draft.trim()) { setAdding(false); setDraft(''); } }}
            placeholder="写点什么，回车保存"
            className="input"
            style={{ flex: 1, fontSize: 'var(--fs-input)' }}
          />
          <button type="button" onClick={addItem} className="btn-primary" style={{ padding: isDesktop ? '8px 14px' : '10px 16px', fontSize: 'var(--fs-sm)', minHeight: 0 }}>
            保存
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => { setAdding(true); setDraft(''); }}
          className="flex items-center gap-1.5"
          style={{
            width: '100%',
            border: 'none',
            background: 'transparent',
            color: 'var(--ink-faint)',
            cursor: 'pointer',
            fontSize: 'var(--fs-sm)',
            fontWeight: 600,
            padding: isDesktop ? '12px 0' : '14px 0',
            borderTop: '1px solid var(--line)',
          }}
        >
          <Plus size={isDesktop ? 15 : 17} /> 添加待办
        </button>
      )}
    </div>
  );
}
