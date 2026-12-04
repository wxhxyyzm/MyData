import { supabase } from './supabase';
import { formatDate, toDateStr, todayStr } from './utils';

// ─────────────────────────────────────────────────────────────
// 数据仓库（带缓存的只读层）
//
// 云端数据库单次往返约 0.9~1.5 秒，一次页面切换如果打五六个请求，
// 用户就要盯着加载动画等两秒以上。这里把「同一份数据」收敛成一次请求，
// 并在内存里缓存，多个组件/多个页面复用同一份结果。
//
// 写操作后调用 invalidate(...keys) 让缓存失效即可。
// ─────────────────────────────────────────────────────────────

// 数据以「写入时失效」为准（api.js 里每个写操作后都会 invalidate），
// TTL 只是兜底，防止长时间开着页面看到过期内容。所以给宽一点。
const TTL = 5 * 60_000;
const store = new Map(); // key -> { at, data }
const inflight = new Map(); // key -> Promise，避免并发重复请求

/**
 * 当前缓存归属的账号 id。
 *
 * **换账号必须清空缓存。** store 是模块级单例，登出/换号只换了 session，
 * 并不会重建它；于是上一个账号的数据会在 TTL（5 分钟）内继续被读出来。
 * 现象：换一个账号登录，居然还能看见别人的玄关和健身房数据。
 * 走缓存的房间会中招，直连数据库的房间（书房）不会 —— 所以那几块看起来正常。
 *
 * 用「id 比对」而不是「无条件清空」：token 续期、同一账号重新登录都不该白清一次。
 * 而登录/登出这些真正的身份切换点由 useAuth 额外兜底（见那边注释）。
 */
let scope = null;

/**
 * 切换账号作用域。id 变了才清缓存；同一账号（含 token 续期）是空操作。
 * 必须在 setSession 之前调用 —— 顺序反了，子页面会先渲染出旧账号的数据。
 */
export function setScope(ownerId) {
  const next = ownerId || null;
  if (next === scope) return;
  scope = next;
  store.clear();
  inflight.clear();
}

/** 读缓存；命中且未过期则直接返回，否则执行 fetcher 并缓存。 */
function cached(key, fetcher, { force = false } = {}) {
  const hit = store.get(key);
  if (!force && hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.data);
  if (inflight.has(key)) return inflight.get(key);

  const startScope = scope; // 记下发起请求时的账号
  const task = fetcher()
    .then((data) => {
      // 请求途中换了账号：这份数据属于上一个账号，丢弃，绝不写进缓存
      if (startScope !== scope) return data;
      store.set(key, { at: Date.now(), data });
      return data;
    })
    .finally(() => {
      // 只在还指向自己时才删，避免把换号后新建的同名请求给删掉
      if (inflight.get(key) === task) inflight.delete(key);
    });

  inflight.set(key, task);
  return task;
}

/**
 * 让指定缓存键失效；不传参数则清空全部。
 */
export function invalidate(...keys) {
  if (keys.length === 0) store.clear();
  else keys.forEach((key) => store.delete(key));
}

const KEY = {
  todos: 'foyer:todos',
  lists: 'foyer:lists',
  notes: 'foyer:notes',
  entries: 'gym:entries',
  custom: 'gym:custom',
  diary: 'diary:entries',
};

// ── 玄关 ────────────────────────────────────────────────────

/** 所有待办一次取全（历史上分别按「未完成」和「按清单」抓了多次）。 */
export function fetchAllTodos({ force = false } = {}) {
  return cached(KEY.todos, async () => {
    const { data, error } = await supabase.from('foyer_todos').select('*');
    if (error) throw error;
    return data || [];
  }, { force });
}

export function fetchLists({ includeArchived = true, force = false } = {}) {
  return cached(KEY.lists, async () => {
    const { data, error } = await supabase.from('foyer_lists').select('*');
    if (error) throw error;
    return (data || []).slice().sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      const byOrder = (a.sort_order ?? 0) - (b.sort_order ?? 0);
      if (byOrder !== 0) return byOrder;
      return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    });
  }, { force }).then((rows) => (includeArchived ? rows : rows.filter((row) => !row.archived)));
}

export function fetchNotes({ force = false } = {}) {
  return cached(KEY.notes, async () => {
    const { data, error } = await supabase.from('foyer_notes').select('*');
    if (error) throw error;
    return (data || []).slice().sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  }, { force });
}

export function fetchCustomPresets({ force = false } = {}) {
  return cached(KEY.custom, async () => {
    const { data, error } = await supabase.from('workout_custom').select('*').limit(1);
    if (error) throw error;
    return data?.[0] ?? { cardio: [], strength: [], locations: [] };
  }, { force });
}

export function fetchWorkoutEntries({ force = false } = {}) {
  return cached(KEY.entries, async () => {
    const { data, error } = await supabase.from('workout_entries').select('*');
    if (error) throw error;
    return (data || [])
      // 表结构是 (id, owner_id, data JSONB, created_at)，业务字段都在 data 里。
      // 这里统一摊平，避免调用方一半拿到 row、一半拿到 entry 而互相踩空。
      .map((row) => ({ ...(row.data || {}), id: row.id }))
      .sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  }, { force });
}

export function fetchDiaryEntries({ force = false } = {}) {
  return cached(KEY.diary, async () => {
    const { data, error } = await supabase.from('diary_entries').select('*').order('entry_date', { ascending: false });
    if (error) throw error;
    return data || [];
  }, { force });
}

// ── 大厅「今日总览」 ─────────────────────────────────────────

async function loadRaw({ force = false } = {}) {
  // 五张表并行取：之前 diary 是等前四张 promise.all 结束后再单独 await 的，
  // 白白多一次串行往返，大厅因此慢一拍。
  const [todos, lists, notes, entries, diary] = await Promise.all([
    fetchAllTodos({ force }),
    fetchLists({ force }),
    fetchNotes({ force }),
    fetchWorkoutEntries({ force }),
    // 日记加载失败不应拖垮整个总览（容错）
    fetchDiaryEntries({ force }).catch((e) => {
      console.error('[overview] 日记加载失败（不影响其余总览）:', e);
      return [];
    }),
  ]);
  return { todos, lists, notes, entries, diary };
}

/**
 * 一次性算好大厅需要的全部内容：
 * 房间卡片摘要、待办列表、以及各房间的 preview 文案。
 * 之前这部分被拆成 loadTodayOverview + useFoyerPreview + useGymPreview 三处，
 * 同一张表被查了 2~3 次，现在合并成一次。
 */
export function fetchOverview({ force = false } = {}) {
  return cached('hall:overview', async () => {
    // diary 必须一起往下传 —— 之前这里漏了它，导致书房卡片永远拿到空数组
    const { todos, lists, notes, entries, diary } = await loadRaw({ force });
    return buildOverview({ todos, lists, notes, entries, diary });
  }, { force });
}

// ── 纯计算部分（无 IO，便于测试与复用）──────────────────────

export const ROOM_THEMES = {
  foyer: { name: '玄关', emoji: '🚪', color: '#b45309', colorSoft: '#fef3c7', path: '/foyer' },
  gym: { name: '健身房', emoji: '🏋️', color: '#d9603b', colorSoft: '#f2c9b5', path: '/gym' },
  diary: { name: '书房', emoji: '📚', color: '#5b6ee1', colorSoft: '#e3e8ff', path: '/diary' },
};

export function buildOverview({ todos, lists, notes, entries, diary = [] }) {
  const today = todayStr();
  const listMap = Object.fromEntries(lists.map((list) => [String(list.id), list]));
  // 常驻待办：仅「今日待办」清单（用户指定的常驻清单），其余清单的待办不进大厅
  const residentListId = (() => {
    const exact = lists.find((l) => (l.title || '').trim() === '今日待办');
    if (exact) return exact.id;
    // 容错：标题含「今日待办」也算，避免用户手滑加了空格
    const loose = lists.find((l) => (l.title || '').includes('今日待办'));
    return loose?.id ?? null;
  })();
  const residentEmoji = residentListId != null ? (listMap[String(residentListId)]?.emoji || '📋') : '📋';
  const pending = todos.filter(
    (todo) => !todo.done && (residentListId == null || String(todo.list_id) === String(residentListId)),
  );

  const pendingItems = pending
    .slice()
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')))
    .map((todo) => ({
      id: todo.id,
      text: todo.text,
      listId: residentListId,
      listTitle: '待办事项',
      listEmoji: residentEmoji,
      path: residentListId != null ? `/foyer/list/${residentListId}` : '/foyer',
    }));

  const foyer = {
    id: 'foyer',
    ...ROOM_THEMES.foyer,
    hint: pending.length > 0
      ? `${pending.length} 项待办 · ${notes.length} 条灵感`
      : `待办已清空 · ${notes.length} 条灵感`,
    level: pending.length > 0 ? 'doing' : 'ok',
    todos: pendingItems,
    pendingCount: pending.length,
    noteCount: notes.length,
    done: 0,
    total: null,
    preview: pending.length === 0 && notes.length === 0
      ? '还没有记录'
      : [
        pending.length > 0 ? `${pending.length} 项待办` : null,
        notes.length > 0 ? `${notes.length} 条灵感` : null,
      ].filter(Boolean).join(' · '),
  };

  const todayEntries = entries.filter((entry) => entry.date === today);
  const totalMinutes = todayEntries
    .filter((entry) => entry.type === 'cardio')
    .reduce((sum, entry) => sum + Number(entry.duration || 0), 0);
  const totalCalories = todayEntries.reduce((sum, entry) => sum + Number(entry.calories || 0), 0);

  // 连续训练天数：今天没练也不断链，从昨天回溯
  const dateSet = new Set(entries.map((entry) => entry.date).filter(Boolean));
  let streak = 0;
  const cursor = new Date(`${today}T00:00:00`);
  if (!dateSet.has(today)) cursor.setDate(cursor.getDate() - 1);
  while (dateSet.has(toDateStr(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const gym = {
    id: 'gym',
    ...ROOM_THEMES.gym,
    done: todayEntries.length > 0 ? 1 : 0,
    total: 1,
    hint: todayEntries.length > 0
      ? `今日已练 ${todayEntries.length} 次${totalMinutes ? ` · ${totalMinutes} 分钟` : ''}${totalCalories ? ` · ${totalCalories} kcal` : ''}`
      : streak > 0
        ? `今天还没动 · 连续 ${streak} 天`
        : '今天还没记录',
    level: todayEntries.length > 0 ? 'ok' : 'warn',
    extra: { count: todayEntries.length, totalMinutes, totalCalories, streak },
    preview: entries.length === 0
      ? '还没开始记录'
      : (() => {
        const entry = entries[0]; // fetchWorkoutEntries 已按 id 倒序且字段已摊平
        const detail = entry.type === 'cardio'
          ? `${entry.name} ${entry.duration}min`
          : `${entry.name} ${entry.sets}x${entry.reps}`;
        return `上次训练 · ${formatDate(entry.date)} ${detail}`;
      })(),
  };

  // 书房按「天」统计，不是「篇」——同一天可能因重复保存留下多条记录，
  // 直接数 length 会把天数算多，所以必须按 entry_date 去重。
  const diaryEntries = diary || [];
  const diaryDateSet = new Set(diaryEntries.map((e) => e.entry_date).filter(Boolean));
  const diaryDays = diaryDateSet.size;
  const lastDiaryDate = [...diaryDateSet].sort().reverse()[0] || null;

  // 连续记录天数：沿用健身房口径 —— 今天写了从今天回溯；今天没写从昨天回溯（不断链）
  let diaryStreak = 0;
  const diaryCursor = new Date(`${today}T00:00:00`);
  if (!diaryDateSet.has(today)) diaryCursor.setDate(diaryCursor.getDate() - 1);
  while (diaryDateSet.has(toDateStr(diaryCursor))) {
    diaryStreak += 1;
    diaryCursor.setDate(diaryCursor.getDate() - 1);
  }

  const diaryText = (() => {
    if (diaryDays === 0) return '还没开始写';
    const parts = [`已记录 ${diaryDays} 天`];
    if (diaryStreak > 0) parts.push(`连续 ${diaryStreak} 天`);
    else if (lastDiaryDate) parts.push(`上次 ${formatDate(lastDiaryDate)}`);
    return parts.join(' · ');
  })();

  const diaryRoom = {
    id: 'diary',
    ...ROOM_THEMES.diary,
    done: 0,
    total: null,
    hint: diaryDays === 0 ? '还没有记录' : diaryText,
    level: 'ok',
    preview: diaryText,
    days: diaryDays,
    streak: diaryStreak,
    wroteToday: diaryDateSet.has(today),
  };

  const rooms = [foyer, gym, diaryRoom];
  const actionable = rooms.filter((room) => room.total !== null && room.done < room.total);

  return {
    rooms,
    todos: pendingItems,
    // diaryRoom 才是房间对象；写 diary.preview 会取到原始数组的 .preview，恒为 undefined，
    // 书房卡片就永远显示灰色骨架条。这里必须用 diaryRoom。
    previews: { foyer: foyer.preview, gym: gym.preview, diary: diaryRoom.preview },
    headline: { actionableCount: actionable.length, pendingTodos: pendingItems.length },
  };
}

/**
 * 预热：在用户还没点进去之前，把该房间要用的数据先拉进缓存。
 *
 * 复用的都是同一个缓存键，所以预热过的数据在目标页面会立刻命中，
 * 点击房间时基本是瞬时打开（否则要等 1~2 秒的云端往返）。
 */
export function prefetchRoom(roomId) {
  const tasks = {
    foyer: () => Promise.all([fetchAllTodos(), fetchLists(), fetchNotes()]),
    gym: () => Promise.all([fetchWorkoutEntries(), fetchCustomPresets()]),
    diary: () => fetchDiaryEntries(),
  };
  const task = tasks[roomId];
  if (!task) return;
  // 静默失败即可，预热不成功就退化成正常加载
  task().catch(() => {});
}

/**
 * 空闲时段预热全部房间，减少首次进入的等待。
 *
 * 大厅自己已经拉过一次总览，但各房间页面用的是「各表自己的缓存键」，
 * 与总览不是同一份，所以这里要单独预热一遍。否则点进房间仍要等一次云端往返。
 * 三个房间都要列全——之前漏了 diary，进书房就会慢一拍。
 */
export function prefetchAll() {
  const run = () => {
    prefetchRoom('foyer');
    prefetchRoom('gym');
    prefetchRoom('diary');
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1200);
}
