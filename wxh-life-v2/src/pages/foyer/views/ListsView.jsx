import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  SortableContext, arrayMove, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Archive, Check, GripVertical, Pin, PinOff, Plus, RotateCcw, Trash2, X } from '../../../icons';
import { useAuth } from '../../../hooks/useAuth';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { useToast } from '../../../hooks/useToast';
import { useConfirm } from '../../../components/ConfirmDialog';
import {
  deleteList, insertList, loadListSummaries, saveListOrder, updateList,
} from '../api';
import { sheetScroll, useKeyboardInset } from '../../../lib/mobile';
import { LIST_EMOJIS } from '../presets';

// ─────────────────────────────────────────────────────────────
// 清单管理
//
// 整理能力：拖拽排序（存数据库，换设备一致）、置顶/取消置顶、归档/恢复。
// 排序不再用 localStorage —— 那会让换设备后顺序被打回原形。
// ─────────────────────────────────────────────────────────────

export default function ListsView({ lists, setLists, archivedLists = [], setArchivedLists }) {
  const { isOwner } = useAuth();
  const isDesktop = useIsDesktop();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [addOpen, setAddOpen] = useState(false);
  const [counts, setCounts] = useState({});
  const [previews, setPreviews] = useState({});
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    let alive = true;
    // 计数与预览合并在一次请求内算好（底层共用同一份待办缓存）
    loadListSummaries()
      .then((summary) => {
        if (!alive) return;
        setCounts(summary.counts);
        setPreviews(summary.previews);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [lists]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
  );

  const pinned = lists.filter((l) => l.is_pinned);
  const normal = lists.filter((l) => !l.is_pinned);

  /** 拖拽结束后把新顺序整体写回数据库 */
  const commitOrder = async (newOrder) => {
    setLists(newOrder);
    try {
      await saveListOrder(newOrder.map((l) => l.id));
    } catch (error) {
      showToast(error.message || '排序保存失败');
    }
  };

  const handleDragEnd = (group) => (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = group.findIndex((l) => String(l.id) === String(active.id));
    const newIdx = group.findIndex((l) => String(l.id) === String(over.id));
    if (oldIdx === -1 || newIdx === -1) return;
    const reordered = arrayMove(group, oldIdx, newIdx);
    const isPinnedGroup = reordered[0]?.is_pinned;
    commitOrder(isPinnedGroup ? [...reordered, ...normal] : [...pinned, ...reordered]);
  };

  const togglePin = async (list) => {
    const next = !list.is_pinned;
    setLists((prev) => prev.map((l) => (l.id === list.id ? { ...l, is_pinned: next } : l)));
    try {
      await updateList(list.id, { is_pinned: next });
      showToast(next ? '已置顶' : '已取消置顶');
    } catch (error) {
      setLists((prev) => prev.map((l) => (l.id === list.id ? { ...l, is_pinned: !next } : l)));
      showToast(error.message);
    }
  };

  const toggleArchive = async (list) => {
    const next = !list.archived;
    try {
      await updateList(list.id, { archived: next });
      if (next) {
        setLists((prev) => prev.filter((l) => l.id !== list.id));
        setArchivedLists?.((prev) => [...prev, { ...list, archived: true }]);
        showToast('已归档');
      } else {
        setArchivedLists?.((prev) => prev.filter((l) => l.id !== list.id));
        setLists((prev) => [...prev, { ...list, archived: false }]);
        showToast('已恢复');
      }
    } catch (error) {
      showToast(error.message);
    }
  };

  const handleAdd = async (data) => {
    if (!isOwner) { showToast('只读模式'); return; }
    const list = await insertList(data);
    setLists((prev) => [...prev, list]);
    setAddOpen(false);
    showToast('清单已创建 ✓');
  };

  const handleDelete = async (id) => {
    if (!isOwner) return;
    const list = lists.find((l) => l.id === id);
    const todoCount = counts[String(id)]?.total || 0;
    const ok = await confirm({
      title: `删除清单「${list?.title || ''}」`,
      message: todoCount > 0
        ? `该清单下还有 ${todoCount} 项待办，会一并删除且无法恢复。`
        : '删除后无法恢复，确定吗？',
      confirmText: '删除清单',
      danger: true,
    });
    if (!ok) return;
    const prevLists = lists;
    const prevArchived = archivedLists;
    setLists((prev) => prev.filter((l) => l.id !== id));
    setArchivedLists?.((prev) => prev.filter((l) => l.id !== id));
    try {
      await deleteList(id);
      showToast('已删除');
    } catch (error) {
      setLists(prevLists);
      setArchivedLists?.(prevArchived);
      showToast(error.message || '删除失败');
    }
  };

  const renderCard = (list, opts = {}) => (
    <SortableListCard
      key={list.id}
      list={list}
      counts={counts[String(list.id)]}
      preview={previews[String(list.id)]}
      isDraggable={isOwner && !opts.noDrag}
      onTogglePin={isOwner ? togglePin : null}
      onArchive={isOwner ? (list.archived ? toggleArchive : toggleArchive) : null}
      onDelete={isOwner ? handleDelete : null}
    />
  );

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
          <Plus size={16} /> 新建清单
        </button>
      )}

      {pinned.length > 0 && (
        <section style={{ marginBottom: normal.length ? 22 : 0 }}>
          <GroupLabel>常驻清单 · {pinned.length}</GroupLabel>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd(pinned)}>
            <SortableContext items={pinned.map((l) => String(l.id))} strategy={verticalListSortingStrategy}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 12 : 14 }}>
                {pinned.map((list) => renderCard(list))}
              </div>
            </SortableContext>
          </DndContext>
        </section>
      )}

      {normal.length > 0 && (
        <section>
          <GroupLabel>我的清单 · {normal.length}</GroupLabel>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd(normal)}>
            <SortableContext items={normal.map((l) => String(l.id))} strategy={verticalListSortingStrategy}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 12 : 14 }}>
                {normal.map((list) => renderCard(list))}
              </div>
            </SortableContext>
          </DndContext>
        </section>
      )}

      {lists.length === 0 && <EmptyState />}

      {/* 归档区 */}
      {archivedLists.length > 0 && (
        <section style={{ marginTop: isDesktop ? 22 : 20 }}>
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            className="mono flex items-center gap-1.5"
            style={{
              marginBottom: 12,
              padding: '6px 0',
              border: 'none',
              background: 'transparent',
              color: 'var(--ink-faint)',
              fontSize: 'var(--fs-xs)',
            }}
          >
            <Archive size={14} />
            已归档 · {archivedLists.length}
          </button>
          {showArchived && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 12 : 14, opacity: 0.75 }}>
              {archivedLists.map((list) => renderCard(list, { noDrag: true }))}
            </div>
          )}
        </section>
      )}

      {addOpen && <AddListModal onConfirm={handleAdd} onCancel={() => setAddOpen(false)} />}
    </div>
  );
}

function GroupLabel({ children }) {
  const isDesktop = useIsDesktop();
  return (
    <div
      className="label mb-2.5 px-1"
      style={{ color: 'var(--ink-faint)' }}
    >
      {children}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="card text-center" style={{ padding: 44 }}>
      <div style={{ fontSize: 'var(--fs-emoji-xl)', marginBottom: 12 }}>📋</div>
      <div className="display font-semibold" style={{ fontSize: 'var(--fs-lg)' }}>还没有清单</div>
      <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', marginTop: 6 }}>
        新建清单，管理购物、待办、出行计划
      </div>
    </div>
  );
}

function SortableListCard(props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: String(props.list.id),
    disabled: !props.isDraggable,
  });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 10 : undefined,
        position: 'relative',
      }}
    >
      <ListCard
        {...props}
        dragProps={props.isDraggable ? { ...attributes, ...listeners } : null}
      />
    </div>
  );
}

function ListCard({ list, counts, preview, dragProps, onTogglePin, onArchive, onDelete }) {
  const isDesktop = useIsDesktop();
  const total = counts?.total || 0;
  const done = counts?.done || 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const complete = total > 0 && done === total;

  const handleDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onDelete(list.id);
  };

  const iconBtn = (size, title, color, onClick, children) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{
        background: 'none',
        border: 'none',
        borderRadius: 8,
        color,
        cursor: 'pointer',
        width: isDesktop ? 34 : 42,
        height: isDesktop ? 34 : 42,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {children}
    </button>
  );

  return (
    <div className="card overflow-hidden" style={{ display: 'flex', alignItems: 'stretch' }}>
      {dragProps && (
        <div
          {...dragProps}
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '0 4px 0 12px',
            color: 'var(--ink-faint)',
            cursor: 'grab',
            touchAction: 'none',
            flexShrink: 0,
          }}
        >
          <GripVertical size={isDesktop ? 15 : 18} />
        </div>
      )}

      <Link
        to={`/foyer/list/${list.id}`}
        style={{
          flex: 1,
          minWidth: 0,
          display: 'block',
          padding: isDesktop ? '14px 0' : '17px 0',
          paddingRight: 16,
          textDecoration: 'none',
        }}
      >
        <div className="flex items-center gap-3">
          <div
            style={{
              width: isDesktop ? 40 : 48,
              height: isDesktop ? 40 : 48,
              borderRadius: isDesktop ? 10 : 13,
              background: complete ? '#dcfce7' : 'var(--accent-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 'var(--fs-emoji-md)',
              flexShrink: 0,
            }}
          >
            {list.emoji}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              className="font-semibold truncate"
              style={{ fontSize: 'var(--fs-md)', color: 'var(--ink)' }}
            >
              {list.title}
            </div>
            <div
              className="mono mt-0.5"
              style={{ fontSize: 'var(--fs-xs)', color: complete ? '#16a34a' : 'var(--ink-faint)' }}
            >
              {total === 0
                ? '还没有事项'
                : complete
                  ? '全部完成 ✓'
                  : done === 0
                    ? `${total} 项待完成`
                    : `${done}/${total} 已完成`}
            </div>
          </div>
        </div>

        {total > 0 && (
          <div
            style={{
              height: isDesktop ? 4 : 5,
              background: 'var(--line)',
              borderRadius: 3,
              overflow: 'hidden',
              marginTop: isDesktop ? 10 : 12,
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${pct}%`,
                background: complete ? '#16a34a' : 'var(--accent)',
                borderRadius: 3,
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        )}

        {preview?.length > 0 && (
          <div
            className="scrollbar-hide"
            style={{
              maxHeight: '7.5rem',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              marginTop: isDesktop ? 10 : 12,
            }}
          >
            {preview.map((todo) => (
              <div
                key={todo.id}
                className="flex items-start gap-2"
                style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    border: '1.5px solid var(--ink-faint)',
                    flexShrink: 0,
                    marginTop: 5,
                    display: 'inline-block',
                  }}
                />
                <span>{todo.text}</span>
              </div>
            ))}
          </div>
        )}
      </Link>

      {/* 操作区 */}
      <div
        className="flex flex-col justify-center"
        style={{ flexShrink: 0, paddingRight: 8, gap: 2 }}
      >
        {list.archived ? (
          iconBtn(15, '恢复', 'var(--accent)', () => onArchive(list), <RotateCcw size={15} />)
        ) : (
          <>
            {onTogglePin && iconBtn(
              15,
              list.is_pinned ? '取消置顶' : '置顶',
              list.is_pinned ? 'var(--accent)' : 'var(--ink-faint)',
              () => onTogglePin(list),
              list.is_pinned ? <PinOff size={15} /> : <Pin size={15} />,
            )}
            {onArchive && iconBtn(15, '归档', 'var(--ink-faint)', () => onArchive(list), <Archive size={15} />)}
          </>
        )}
        {onDelete && iconBtn(
          15,
          '删除清单',
          'var(--ink-faint)',
          handleDelete,
          <Trash2 size={15} />,
        )}
      </div>
    </div>
  );
}

function AddListModal({ onConfirm, onCancel }) {
  const isDesktop = useIsDesktop();
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('📋');
  // 手机端键盘弹起时把抽屉顶上去
  const kbInset = useKeyboardInset(isDesktop);
  const maxSheetHeight = isDesktop ? '88vh' : kbInset ? `calc(88vh - ${kbInset}px)` : '88vh';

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
          maxWidth: isDesktop ? 440 : '100%',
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
          <div className="display font-bold" style={{ fontSize: 'var(--fs-xl)' }}>新建清单</div>
          <button type="button" onClick={onCancel} style={{ border: 'none', background: 'transparent', padding: 6 }}>
            <X size={18} style={{ color: 'var(--ink-faint)' }} />
          </button>
        </div>

        <div className="mb-4">
          <span
            className="label block mb-2"
            style={{ color: 'var(--ink-faint)' }}
          >
            选个图标
          </span>
          {/* auto-fill：固定 8 列在窄屏上会把弹窗顶宽（8×41px + 间距 > 视觉宽度），
              改成按最小 40px 自动排布，窄屏落 6 列、宽屏更多 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(40px, 1fr))', gap: isDesktop ? 6 : 8 }}>
            {LIST_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                style={{
                  fontSize: 'var(--fs-emoji-md)',
                  padding: isDesktop ? 6 : 8,
                  border: `1.5px solid ${emoji === e ? 'var(--accent)' : 'transparent'}`,
                  borderRadius: 9,
                  background: emoji === e ? 'var(--accent-soft)' : 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <label className="block mb-5">
          <span
            className="label block mb-1.5"
            style={{ color: 'var(--ink-faint)' }}
          >
            清单名称
          </span>
          <input
            className="input"
            style={{ fontSize: 'var(--fs-input)' }}
            placeholder="例如：旅游清单、工作任务…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter' && title.trim()) onConfirm({ title: title.trim(), emoji }); }}
          />
        </label>

        <div className="flex gap-3">
          <button type="button" className="btn-ghost" style={{ flex: 1, minHeight: isDesktop ? 46 : 50 }} onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 2, minHeight: isDesktop ? 46 : 50 }}
            disabled={!title.trim()}
            onClick={() => onConfirm({ title: title.trim(), emoji })}
          >
            <Check size={16} /> 创建
          </button>
        </div>
      </div>
    </div>
  );
}
