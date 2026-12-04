import { fetchAllTodos, fetchLists, fetchNotes, invalidate } from '../../lib/overview';
import { supabase } from '../../lib/supabase';

// ── Notes ──────────────────────────────────────────────
export async function loadNotes({ force = false } = {}) {
  return fetchNotes({ force });
}

export async function insertNote({ content, date, mood, tags, keyword }) {
  const row = { content, date, mood: mood || null, tags: tags || [], keyword: keyword || null };
  const { data, error } = await supabase.from('foyer_notes').insert(row).select();
  if (error) throw error;
  invalidate('foyer:notes', 'hall:overview');
  return data?.[0];
}

export async function updateNote(id, patch) {
  const { error } = await supabase.from('foyer_notes').update(patch).eq('id', id);
  if (error) throw error;
  invalidate('foyer:notes', 'hall:overview');
}

export async function deleteNote(id) {
  const { error } = await supabase.from('foyer_notes').delete().eq('id', id);
  if (error) throw error;
  invalidate('foyer:notes', 'hall:overview');
}

// ── Lists ──────────────────────────────────────────────
/**
 * 加载清单。
 * 排序完全由数据库承载（sort_order + is_pinned），不再依赖 localStorage，
 * 这样换设备登录后看到的顺序与之前的一致。
 */
export async function loadLists({ includeArchived = false, force = false } = {}) {
  return fetchLists({ includeArchived, force });
}

/**
 * 新清单「追加到末尾」时的排序号。
 *
 * 这里原本是 `sort_order ?? Date.now()` —— 毫秒时间戳约 1.79e12，
 * 而 `foyer_lists.sort_order` 是 **integer**（上限 2147483647），
 * 于是新建清单必然报 `value "1792052784939" is out of range for type integer`。
 *
 * 为什么只在新账号上炸：主账号的清单早就存在、根本走不到这条分支；
 * 换一个新账号时清单为空 → FoyerPage 自动补默认清单 → 一进玄关整页失败。
 *
 * sort_order 的语义是「小的排前面」，所以取现有最大值 +1。
 * 不去把列改成 bigint：那样它会和 saveListOrder 写入的下标（0,1,2…）
 * 混在一起，语义变糊，而且问题根源是「拿时间戳当序数」这个错配。
 */
async function nextListOrder() {
  const existing = await fetchLists({ includeArchived: true }).catch(() => []);
  const max = existing.reduce((acc, l) => Math.max(acc, Number(l.sort_order) || 0), -1);
  return max + 1;
}

export async function insertList({ title, emoji, is_pinned = false, sort_order }) {
  const row = {
    title,
    emoji: emoji || '📋',
    is_pinned,
    archived: false,
    sort_order: sort_order ?? (await nextListOrder()),
  };
  const { data, error } = await supabase.from('foyer_lists').insert(row).select();
  if (error) throw error;
  invalidate('foyer:lists', 'hall:overview');
  return data?.[0];
}

/** 更新清单字段（置顶 / 归档 / 改名 / 换图标 / 排序） */
export async function updateList(id, patch) {
  const { error } = await supabase.from('foyer_lists').update(patch).eq('id', id);
  if (error) throw error;
  invalidate('foyer:lists', 'hall:overview');
}

/** 一次性回写多条清单的排序号 */
export async function saveListOrder(orderedIds) {
  const updates = orderedIds.map((id, index) => updateList(id, { sort_order: index }));
  const results = await Promise.allSettled(updates);
  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length) throw new Error(`${failed.length} 条清单排序保存失败`);
}

export async function deleteList(id) {
  // 先清理清单下的待办，避免留下孤儿数据
  const { error: todoError } = await supabase.from('foyer_todos').delete().eq('list_id', id);
  if (todoError) throw todoError;
  const { error } = await supabase.from('foyer_lists').delete().eq('id', id);
  if (error) throw error;
  invalidate('foyer:lists', 'foyer:todos', 'hall:overview');
}

// ── Todos ──────────────────────────────────────────────
/**
 * 单个清单的待办。
 * 底层一次取全量（缓存），本地过滤 —— 之前按清单查一次，
 * 切清单就要再等一次网络往返。
 */
export async function loadTodos(listId) {
  const all = await fetchAllTodos();
  return all
    .filter((todo) => String(todo.list_id) === String(listId))
    .sort(compareTodos);
}

export async function loadAllTodos() {
  const all = await fetchAllTodos();
  return all.slice().sort(compareTodos);
}

/** 清单页需要的「计数 + 前 5 条预览」一次算好，不再分别打两个请求 */
export async function loadListSummaries() {
  const all = await fetchAllTodos();
  const counts = {};
  const previews = {};
  all
    .slice()
    .sort(compareTodos)
    .forEach((todo) => {
      const key = String(todo.list_id);
      if (!counts[key]) counts[key] = { total: 0, done: 0 };
      counts[key].total += 1;
      if (todo.done) counts[key].done += 1;
      if (!todo.done) {
        if (!previews[key]) previews[key] = [];
        if (previews[key].length < 5) previews[key].push(todo);
      }
    });
  return { counts, previews };
}

function compareTodos(a, b) {
  const byOrder = (a.sort_order ?? 0) - (b.sort_order ?? 0);
  if (byOrder !== 0) return byOrder;
  return String(a.created_at || '').localeCompare(String(b.created_at || ''));
}

export async function insertTodo(listId, text) {
  const { data, error } = await supabase
    .from('foyer_todos')
    .insert({ list_id: listId, text, done: false })
    .select();
  if (error) throw error;
  invalidate('foyer:todos', 'hall:overview');
  return data?.[0];
}

export async function updateTodo(id, patch) {
  const { error } = await supabase.from('foyer_todos').update(patch).eq('id', id);
  if (error) throw error;
  invalidate('foyer:todos', 'hall:overview');
}

export async function deleteTodo(id) {
  const { error } = await supabase.from('foyer_todos').delete().eq('id', id);
  if (error) throw error;
  invalidate('foyer:todos', 'hall:overview');
}

/** 批量变更（勾选/取消勾选/删除），返回成功条数 */
export async function batchUpdateTodos(ids, patch) {
  const { error } = await supabase.from('foyer_todos').update(patch).in('id', ids);
  if (error) throw error;
  invalidate('foyer:todos', 'hall:overview');
  return ids.length;
}

export async function batchDeleteTodos(ids) {
  const { error } = await supabase.from('foyer_todos').delete().in('id', ids);
  if (error) throw error;
  invalidate('foyer:todos', 'hall:overview');
  return ids.length;
}

/** 批量移动到另一个清单 */
export async function batchMoveTodos(ids, targetListId) {
  const { error } = await supabase
    .from('foyer_todos')
    .update({ list_id: targetListId })
    .in('id', ids);
  if (error) throw error;
  invalidate('foyer:todos', 'hall:overview');
  return ids.length;
}

/** 一次性回写待办排序 */
export async function saveTodoOrder(orderedIds) {
  const updates = orderedIds.map((id, index) => updateTodo(id, { sort_order: index }));
  const results = await Promise.allSettled(updates);
  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length) throw new Error(`${failed.length} 条待办排序保存失败`);
}
