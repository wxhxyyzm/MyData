import { supabase } from './supabase';
import { todayStr } from './utils';

// ─────────────────────────────────────────────────────────────
// 数据备份 / 恢复
// 覆盖全部房间的业务表。导出为单个 JSON 快照。
// 新增房间时务必把新表加进 BACKUP_TABLES，否则它不会被快照带走。
// ─────────────────────────────────────────────────────────────

/**
 * 需要备份的表 = 当前账号在云库里的全部业务表（7 张）。
 * key 为表名，label 为中文名，conflictKey 用于 upsert 去重。
 *
 * 前 6 张对应三个房间（玄关 / 健身房 / 书房），是正在用的。
 * health_logs 是早期卧室模块遗留、现已无界面对应的历史数据（2026-05 的体重睡眠记录），
 * 仍然导出——导出的目的是保命，不是只保当前用得着的。
 *
 * 库里的 study_* 四张空表已于 2026-10-15 清理，若这里还留着，导出会报「表不存在」。
 * 所以：**删表必须同步改这里，加表也必须同步改这里。**
 *
 * 全部表都开了 RLS（owner_id = auth.uid()），因此这里 select 出来的
 * 天然只有当前登录账号自己的行，不会串到别人的数据。
 */
export const BACKUP_TABLES = [
  { table: 'foyer_lists', label: '玄关 · 清单', conflictKey: 'id' },
  { table: 'foyer_todos', label: '玄关 · 待办', conflictKey: 'id' },
  { table: 'foyer_notes', label: '玄关 · 灵感', conflictKey: 'id' },
  { table: 'workout_entries', label: '健身房 · 训练记录', conflictKey: 'id' },
  { table: 'workout_custom', label: '健身房 · 自定义预设', conflictKey: 'id' },
  { table: 'diary_entries', label: '书房 · 日记', conflictKey: 'id' },
  { table: 'health_logs', label: '健康日志 · 早期遗留', conflictKey: 'id' },
];

const SCHEMA_VERSION = 1;

/**
 * 导出全量数据快照。
 * @returns {Promise<{version:number, exportedAt:string, tables:Object, counts:Object}>}
 */
export async function exportAllData() {
  const results = await Promise.all(
    BACKUP_TABLES.map(async ({ table }) => {
      const { data, error } = await supabase.from(table).select('*');
      if (error) return [table, [], error.message];
      return [table, data || [], null];
    }),
  );

  const tables = {};
  const counts = {};
  const errors = [];
  results.forEach(([table, rows, error]) => {
    tables[table] = rows;
    counts[table] = rows.length;
    if (error) errors.push(`${table}: ${error}`);
  });

  return {
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    exportedDate: todayStr(),
    tables,
    counts,
    errors,
  };
}

/**
 * 下载 JSON 备份文件。
 */
export async function downloadBackup() {
  const snapshot = await exportAllData();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  link.href = url;
  link.download = `wxh-life-backup-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return snapshot;
}

/**
 * 从快照文件恢复数据。分批 upsert，避免单次请求过大。
 * @param {Object} snapshot 导出的 JSON 对象
 * @param {(progress:{table:string, done:number, total:number, label:string}) => void} [onProgress]
 */
export async function restoreFromSnapshot(snapshot, onProgress) {
  if (!snapshot || typeof snapshot !== 'object' || !snapshot.tables) {
    throw new Error('文件格式不正确，缺少 tables 字段');
  }

  const summary = { inserted: 0, tables: 0, skipped: [] };

  for (const { table, label } of BACKUP_TABLES) {
    const rows = snapshot.tables[table];
    if (!Array.isArray(rows) || rows.length === 0) continue;

    const BATCH = 200;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const { error } = await supabase.from(table).upsert(batch);
      if (error) {
        summary.skipped.push(`${label}: ${error.message}`);
        break;
      }
      summary.inserted += batch.length;
      onProgress?.({ table, label, done: Math.min(i + BATCH, rows.length), total: rows.length });
    }
    summary.tables += 1;
  }

  return summary;
}

/** 读取本地 JSON 文件为对象 */
export function readJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(JSON.parse(String(reader.result)));
      } catch {
        reject(new Error('文件不是合法的 JSON'));
      }
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsText(file);
  });
}

/** 导出为 CSV（用于表格类数据，Excel 可直接打开） */
export function toCsv(rows, columns) {
  const escape = (value) => {
    if (value === null || value === undefined) return '';
    const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const header = columns.join(',');
  const body = rows.map((row) => columns.map((column) => escape(row[column])).join(',')).join('\n');
  return `${header}\n${body}`;
}

export function downloadCsv(filename, csv) {
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
