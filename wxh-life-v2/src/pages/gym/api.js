import { fetchCustomPresets, fetchWorkoutEntries, invalidate } from '../../lib/overview';
import { supabase } from '../../lib/supabase';

// 训练记录：data 列存完整条目，id 由数据库自增生成。
// fetchWorkoutEntries 已经把 data 摊平并带上 id，这里直接用即可。
// 走统一缓存，避免大厅/健身房重复抓同一张表（单次往返约 1~1.5s）。
export async function loadEntries({ force = false } = {}) {
  return fetchWorkoutEntries({ force });
}

export async function insertEntry(entry) {
  const { id, ...payload } = entry;
  const { data, error } = await supabase
    .from('workout_entries')
    .insert({ data: payload })
    .select();
  if (error) throw error;
  invalidate('gym:entries', 'hall:overview');
  return data?.[0]?.id;
}

export async function updateEntry(entry) {
  const { id, ...payload } = entry;
  const { error } = await supabase.from('workout_entries').update({ data: payload }).eq('id', id);
  if (error) throw error;
  invalidate('gym:entries', 'hall:overview');
}

export async function deleteEntryById(id) {
  const { error } = await supabase.from('workout_entries').delete().eq('id', id);
  if (error) throw error;
  invalidate('gym:entries', 'hall:overview');
}

// 自定义预设：单人使用，取最新一条即可（同样走缓存）
export async function loadCustom({ force = false } = {}) {
  const row = await fetchCustomPresets({ force });
  const parsed = row?.data || {};
  return {
    id: row?.id ?? null,
    cardio: Array.isArray(parsed.cardio) ? parsed.cardio : [],
    strength: Array.isArray(parsed.strength) ? parsed.strength : [],
    locations: Array.isArray(parsed.locations) ? parsed.locations : [],
  };
}

export async function saveCustom(custom) {
  const payload = { cardio: custom.cardio || [], strength: custom.strength || [], locations: custom.locations || [] };
  if (custom.id) {
    const { error } = await supabase
      .from('workout_custom')
      .update({ data: payload, updated_at: new Date().toISOString() })
      .eq('id', custom.id);
    if (error) throw error;
    invalidate('gym:custom');
    return custom.id;
  }
  const { data, error } = await supabase
    .from('workout_custom')
    .insert({ data: payload, updated_at: new Date().toISOString() })
    .select();
  if (error) throw error;
  invalidate('gym:custom');
  return data?.[0]?.id;
}
