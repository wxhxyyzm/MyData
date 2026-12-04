import { cloud } from '../../lib/supabase';
import { invalidate } from '../../lib/overview';

// ─────────────────────────────────────────────────────────────
// 日记数据层
// 表 diary_entries：id / owner_id(TEXT DEFAULT auth.uid()) / entry_date(TEXT) /
// raw_text / structured(JSONB) / mood / created_at / updated_at
// owner_id 由数据库填充，前端绝不上传。
// ─────────────────────────────────────────────────────────────

/** 日记模板的标准栏目顺序（UI 渲染与整理都按它；理念：只记事实、原子化、栏目可留空） */
export const DIARY_FIELDS = [
  '作息',
  '饮食',
  '阅读',
  '今日新知',
  '今日要事',
  '今日金句',
  '灵感碎记',
  '运动',
  '今日完成',
  '幸福时刻',
  '梦境与遗憾',
];

/** 每个栏目的「记什么」提示，编辑器中常驻展示，写的时候对照不遗漏 */
export const DIARY_FIELD_HINTS = {
  作息: '几点起、几点睡、睡了多久',
  饮食: '早 / 午 / 晚 吃了什么',
  阅读: '书 / 文章 / 播客',
  今日新知: '今天新学到的知识或道理',
  今日要事: '时间线式记录（见人 / 去地 / 做事）',
  今日金句: '看到或想到的好句子',
  灵感碎记: '突然冒出的点子或想法',
  运动: '身体活动 / 训练',
  今日完成: '今天搞定的事',
  幸福时刻: '开心的小事',
  梦境与遗憾: '梦到的 / 遗憾的',
};

/**
 * 心情选项：固定枚举（只有固定值，统计页的心情分布才有意义）。
 *
 * 顺序按「正向 → 中性 → 负向 → 复杂」排，方便一眼扫到。
 * 新增项注意：emoji 不能与已有项重复；label 一旦上线就不要改，
 * 因为库里存的是 label，改了会让历史数据的心情分布断档。
 */
export const MOOD_OPTIONS = [
  { label: '开心', emoji: '😄' },
  { label: '幸福', emoji: '🥰' },
  { label: '充实', emoji: '🔥' },
  { label: '感恩', emoji: '🙏' },
  { label: '平静', emoji: '😌' },
  { label: '复杂', emoji: '😶‍🌫️' },
  { label: '迷茫', emoji: '🫤' },
  { label: '麻木', emoji: '😑' },
  { label: '疲惫', emoji: '😪' },
  { label: '委屈', emoji: '🥺' },
  { label: '烦躁', emoji: '😤' },
  { label: '生气', emoji: '😠' },
  { label: '焦虑', emoji: '😰' },
  { label: '低落', emoji: '😔' },
  { label: '痛苦', emoji: '😖' },
];

/** 心情存的是 label，展示时补上 emoji；历史自由填写的值原样返回 */
export function moodLabel(mood) {
  const m = (mood || '').trim();
  if (!m) return '';
  const hit = MOOD_OPTIONS.find((o) => o.label === m);
  return hit ? `${hit.emoji} ${hit.label}` : m;
}

export async function loadEntries({ force = false } = {}) {
  const { data, error } = await cloud.database
    .from('diary_entries')
    .select('*')
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveEntry({ id, entry_date, raw_text, structured, mood }) {
  let result;
  if (id) {
    result = await cloud.database
      .from('diary_entries')
      .update({
        entry_date,
        raw_text,
        structured,
        mood: mood || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select();
  } else {
    // 不传 owner_id / created_at，交给数据库 DEFAULT auth.uid() / now()
    result = await cloud.database
      .from('diary_entries')
      .insert({ entry_date, raw_text, structured, mood: mood || null })
      .select();
  }
  if (result.error) throw result.error;
  // 两个键都要清：hall:overview 给大厅卡片用，diary:entries 是 fetchDiaryEntries 的缓存。
  // 只清前者的话，大厅重建时会命中旧的 diary:entries（TTL 5 分钟），
  // 「已记录 N 天」要过 5 分钟才涨。
  invalidate('diary:entries', 'hall:overview');
  return result.data?.[0];
}

export async function deleteEntry(id) {
  const { error } = await cloud.database.from('diary_entries').delete().eq('id', id);
  if (error) throw error;
  invalidate('diary:entries', 'hall:overview');
}

/** 关键词搜索：覆盖 日期 / 原文 / 各栏目文本 / 心情，忽略大小写 */
export function searchEntries(entries, keyword) {
  const kw = (keyword || '').trim().toLowerCase();
  if (!kw) return entries;
  return entries.filter((e) => {
    if (e.entry_date && e.entry_date.toLowerCase().includes(kw)) return true;
    if (e.raw_text && e.raw_text.toLowerCase().includes(kw)) return true;
    if (e.mood && e.mood.toLowerCase().includes(kw)) return true;
    if (e.structured) {
      const joined = Object.values(e.structured).join(' ');
      if (joined.toLowerCase().includes(kw)) return true;
    }
    return false;
  });
}
