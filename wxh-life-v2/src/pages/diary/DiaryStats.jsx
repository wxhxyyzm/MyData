import { useMemo } from 'react';
import { BarChart3, BookOpen, Flame, Heart, TrendingUp } from '../../icons';
import { StatTile, TrendChart, DonutChart } from '../../components/Charts';
import { useIsDesktop } from '../../hooks/useMediaQuery';
import { toDateStr, todayStr } from '../../lib/utils';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
// 心情枚举 14 种；库里可能还留着已下线档位的旧值（如「兴奋」「释然」），
// 按 16 个配色给足，避免循环撞色。
const MOOD_PALETTE = [
  '#5b6ee1', '#e0a13f', '#5aa86a', '#d9603b', '#9b6fd1',
  '#3f9ec1', '#c0556e', '#7a8a99', '#4fa87f', '#b57a3c',
  '#8a6fc4', '#4c93b0', '#b2544f', '#6f8a5a', '#95706a',
  '#57788f',
];

/** 最近 N 天（升序，本地日期字符串） */
function recentDays(n, endStr = todayStr()) {
  const result = [];
  const cursor = new Date(`${endStr}T00:00:00`);
  cursor.setDate(cursor.getDate() - (n - 1));
  for (let i = 0; i < n; i += 1) {
    result.push(toDateStr(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

/** 连续写作天数：今天没写也不算断，从昨天回溯 */
function calcStreak(dateSet) {
  let streak = 0;
  const cursor = new Date(`${todayStr()}T00:00:00`);
  if (!dateSet.has(toDateStr(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (dateSet.has(toDateStr(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** 码点计数（emoji 不会把中文算乱） */
function len(text) {
  return text ? [...String(text)].length : 0;
}

/**
 * 一篇日记的字数。
 *
 * 关键在于**不能只算 raw_text**：直接在模板里填的那篇，raw_text 是空的，
 * 内容全在 structured 里。只算原文会让当天变成 0 字，
 * 热力图格子随之显示成「无记录」的灰色 —— 看起来那天像没写过，
 * 而列表里明明有一篇。
 *
 * 原文与整理后的 structured 内容高度重叠（后者由前者整理而来），
 * 所以取两者的较大值，不重复计数。
 */
function entryWords(entry) {
  const raw = len(entry.raw_text);
  const structuredText = Object.values(entry.structured || {})
    .filter((v) => typeof v === 'string')
    .join('');
  return Math.max(raw, len(structuredText));
}

/**
 * 热力图配色。**必须先看 hasEntry，再看字数**：
 * 「这天有记录」和「这天写了多少字」是两件事。有记录但统计不出字数
 * （比如只填了结构化字段）时，仍要显示成「写过」，只是颜色最浅。
 */
function heatColor(words, hasEntry) {
  if (!hasEntry) return '#eceef7'; // 无记录
  if (!words) return '#c3c9f0'; // 有记录，没统计到字数
  if (words <= 100) return '#c3c9f0';
  if (words <= 300) return '#8c97e0';
  if (words <= 600) return '#5b6ee1';
  return '#3f4fc4';
}

export default function DiaryStats({ entries, isDesktop }) {
  const today = todayStr();

  const model = useMemo(() => {
    const byDate = new Map(); // date -> 字数
    entries.forEach((e) => {
      const w = entryWords(e);
      byDate.set(e.entry_date, (byDate.get(e.entry_date) || 0) + w);
    });
    const dateSet = new Set(entries.map((e) => e.entry_date).filter(Boolean));
    const totalWords = [...byDate.values()].reduce((s, w) => s + w, 0);
    const distinctDays = dateSet.size;

    // 心情分布
    const moodMap = new Map();
    entries.forEach((e) => {
      const m = (e.mood || '').trim();
      if (m) moodMap.set(m, (moodMap.get(m) || 0) + 1);
    });
    const moodSegments = [...moodMap.entries()].map(([label, value], i) => ({
      label,
      value,
      color: MOOD_PALETTE[i % MOOD_PALETTE.length],
    }));

    return {
      total: entries.length,
      streak: calcStreak(dateSet),
      totalWords,
      avgWords: distinctDays ? Math.round(totalWords / distinctDays) : 0,
      byDate,
      dateSet,
      moodSegments,
      moodTotal: moodSegments.reduce((s, m) => s + m.value, 0),
    };
  }, [entries]);

  // 字数趋势：最近 30 天
  const trend = useMemo(() => {
    const days = recentDays(30);
    return days.map((date) => ({
      label: `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`,
      value: model.byDate.get(date) || 0,
    }));
  }, [model]);

  // 写作日历热力图：覆盖「最早一篇 ~ 今天」，最多 26 周（182 天）
  const heat = useMemo(() => {
    const dates = [...model.dateSet].sort();
    const earliest = dates[0] || today;
    let start = new Date(`${earliest}T00:00:00`);
    const end = new Date(`${today}T00:00:00`);
    const spanDays = Math.round((end - start) / 86400000) + 1;
    if (spanDays < 182) {
      start = new Date(end);
      start.setDate(start.getDate() - 181);
    }
    const weeks = [];
    const cursor = new Date(start);
    // 让第一列从周日对齐
    const lead = cursor.getDay();
    cursor.setDate(cursor.getDate() - lead);
    while (cursor <= end) {
      const week = [];
      for (let d = 0; d < 7; d += 1) {
        const ds = toDateStr(cursor);
        if (cursor > end) { week.push(null); }
        else { week.push({ date: ds, words: model.byDate.get(ds) || 0, hasEntry: model.dateSet.has(ds) }); }
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }, [model, today]);

  if (entries.length === 0) {
    return (
      <div className="card" style={{ padding: isDesktop ? 32 : 36, textAlign: 'center' }}>
        <div style={{ fontSize: 'var(--fs-emoji-xl)', lineHeight: 1 }}>📊</div>
        <div className="display font-bold mt-2" style={{ fontSize: 'var(--fs-xl)', color: 'var(--ink)' }}>
          还没有数据
        </div>
        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', marginTop: 6 }}>
          先去「记录」写几篇，统计会自己长出来
        </div>
      </div>
    );
  }

  const cell = isDesktop ? 15 : 13;
  const gap = 3;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? 16 : 14 }}>
      {/* 概览数字卡 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isDesktop ? 'repeat(4, minmax(0,1fr))' : 'repeat(2, minmax(0,1fr))',
          gap: isDesktop ? 14 : 12,
        }}
      >
        <StatTile icon={BookOpen} label="累计篇数" value={model.total} color="#5b6ee1" />
        <StatTile icon={Flame} label="连续写作" value={model.streak} unit="天" color="#e0a13f" />
        <StatTile icon={BarChart3} label="累计字数" value={model.totalWords.toLocaleString()} color="#5aa86a" />
        <StatTile icon={TrendingUp} label="日均字数" value={model.avgWords.toLocaleString()} color="#d9603b" />
      </div>

      {/* 写作日历热力图 */}
      <div className="card" style={{ padding: isDesktop ? 18 : 16 }}>
        <div className="flex items-center justify-between mb-3">
          <div className="display font-bold" style={{ fontSize: 'var(--fs-md)', color: 'var(--ink)' }}>
            写作日历
          </div>
          <div className="flex items-center gap-1" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)' }}>
            <span>少</span>
            {['#eceef7', '#c3c9f0', '#8c97e0', '#5b6ee1', '#3f4fc4'].map((c) => (
              <span key={c} style={{ width: 11, height: 11, borderRadius: 3, background: c, display: 'inline-block' }} />
            ))}
            <span>多</span>
          </div>
        </div>
        <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
          <div style={{ display: 'flex', gap }}>
            {heat.map((week, wi) => (
              <div key={wi} style={{ display: 'flex', flexDirection: 'column', gap }}>
                {week.map((day, di) =>
                  day ? (
                    <div
                      key={di}
                      title={day.hasEntry ? `${day.date} · ${day.words} 字` : `${day.date} · 无记录`}
                      style={{
                        width: cell,
                        height: cell,
                        borderRadius: 3,
                        background: heatColor(day.words, day.hasEntry),
                        transition: 'transform 0.1s ease',
                      }}
                    />
                  ) : (
                    <div key={di} style={{ width: cell, height: cell }} />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1 mt-2" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)' }}>
          {WEEKDAYS.map((w, i) => (
            <span key={i} style={{ width: cell, textAlign: 'center' }}>{i % 2 === 1 ? w : ''}</span>
          ))}
          <span style={{ marginLeft: 6 }}>行=周几 · 每列=一周</span>
        </div>
      </div>

      {/* 字数趋势 */}
      <div className="card" style={{ padding: isDesktop ? 18 : 16 }}>
        <div className="display font-bold mb-3" style={{ fontSize: 'var(--fs-md)', color: 'var(--ink)' }}>
          字数趋势（近 30 天）
        </div>
        <TrendChart data={trend} color="#5b6ee1" unit=" 字" height={isDesktop ? 170 : 150} />
      </div>

      {/* 心情分布 */}
      <div className="card" style={{ padding: isDesktop ? 18 : 16 }}>
        <div className="flex items-center gap-1.5 mb-3">
          <Heart size={isDesktop ? 16 : 18} style={{ color: '#d9603b' }} />
          <div className="display font-bold" style={{ fontSize: 'var(--fs-md)', color: 'var(--ink)' }}>
            心情分布
          </div>
        </div>
        {model.moodTotal === 0 ? (
          <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)' }}>
            还没有记录心情（写日记时填「心情」就会在这里统计）
          </div>
        ) : (
          <div className="flex items-center gap-4 flex-wrap">
            <DonutChart
              segments={model.moodSegments}
              size={isDesktop ? 140 : 120}
              centerValue={model.moodTotal}
              centerLabel="条心情"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
              {model.moodSegments.map((s) => (
                <div key={s.label} className="flex items-center gap-2" style={{ fontSize: 'var(--fs-sm)' }}>
                  <span style={{ width: 11, height: 11, borderRadius: 3, background: s.color, flexShrink: 0 }} />
                  <span style={{ color: 'var(--ink)' }}>{s.label}</span>
                  <span style={{ color: 'var(--ink-faint)', marginLeft: 'auto' }}>{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
