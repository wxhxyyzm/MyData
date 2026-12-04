import { useMemo, useState } from 'react';
import { BarChart, DonutChart, StatTile, TrendChart } from '../../../components/Charts';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { toDateStr, todayStr } from '../../../lib/utils';
import { Activity, CalendarDays, Clock, Flame } from '../../../icons';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 生成最近 N 天的日期数组（升序）。用本地日期拼字符串，避免 UTC 偏移一天。 */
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

/** 计算连续训练天数 */
function calcStreak(dateSet) {
  let streak = 0;
  const cursor = new Date(`${todayStr()}T00:00:00`);
  if (!dateSet.has(toDateStr(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dateSet.has(toDateStr(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function StatsView({ entries }) {
  const isDesktop = useIsDesktop();
  const today = todayStr();

  // 最近一次训练距今多远（没有记录时按 0 处理）
  const latestDate = entries.map((e) => e.date).filter(Boolean).sort().pop() || null;
  const latestGap = latestDate
    ? Math.round((new Date(`${today}T00:00:00`) - new Date(`${latestDate}T00:00:00`)) / 86400000)
    : 0;

  // 默认区间跟着数据走：最近一次训练距今多远，就至少铺开到那里。
  // 否则一段时间没练，进来看到的就是一张全 0 的空图。
  const [range, setRange] = useState(() => {
    if (!latestDate) return 14;
    if (latestGap <= 7) return 7;
    if (latestGap <= 14) return 14;
    if (latestGap <= 30) return 30;
    return 90;
  });

  // 趋势窗口的终点：如果最近一次训练已经久远（超出所选区间），
  // 就锚定在「最后一次训练」那天——看趋势关心的是最近的活跃期，而不是一段全 0 的近期。
  const trendEnd = latestGap > range ? latestDate : today;

  const stats = useMemo(() => {
    const dateSet = new Set(entries.map((e) => e.date).filter(Boolean));
    const cardio = entries.filter((e) => e.type === 'cardio');
    const strength = entries.filter((e) => e.type === 'strength');
    const totalMinutes = cardio.reduce((s, e) => s + (e.duration || 0), 0);
    const totalCalories = entries.reduce((s, e) => s + (e.calories || 0), 0);
    const thisMonth = entries.filter((e) => String(e.date || '').startsWith(today.slice(0, 7)));

    return {
      total: entries.length,
      activeDays: dateSet.size,
      streak: calcStreak(dateSet),
      cardioCount: cardio.length,
      strengthCount: strength.length,
      totalMinutes,
      totalCalories,
      monthCount: thisMonth.length,
      avgCalories: entries.length ? Math.round(totalCalories / entries.length) : 0,
    };
  }, [entries, today]);

  // 卡路里趋势
  const calTrend = useMemo(() => {
    const days = recentDays(range, trendEnd);
    return days.map((date) => {
      const dayEntries = entries.filter((e) => e.date === date);
      return {
        label: `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`,
        value: dayEntries.reduce((s, e) => s + (e.calories || 0), 0),
      };
    });
  }, [entries, range, trendEnd]);

  // 时长趋势
  const minTrend = useMemo(() => {
    const days = recentDays(range, trendEnd);
    return days.map((date) => {
      const dayEntries = entries.filter((e) => e.date === date && e.type === 'cardio');
      return {
        label: `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`,
        value: dayEntries.reduce((s, e) => s + (e.duration || 0), 0),
      };
    });
  }, [entries, range, trendEnd]);

  // 星期分布
  const weekdayData = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    // 周一放在首位
    const order = [1, 2, 3, 4, 5, 6, 0];
    entries.forEach((e) => {
      if (!e.date) return;
      const day = new Date(`${e.date}T00:00:00`).getDay();
      counts[day] += 1;
    });
    return order.map((day) => ({ label: WEEKDAYS[day].slice(1), value: counts[day] }));
  }, [entries]);

  // 有氧 / 无氧 占比
  const typeSegments = [
    { label: '有氧', value: stats.cardioCount, color: 'var(--accent)' },
    { label: '无氧', value: stats.strengthCount, color: 'var(--accent-2)' },
  ];

  // 最常练的项目 TOP5
  const topExercises = useMemo(() => {
    const map = {};
    entries.forEach((e) => {
      if (!e.name) return;
      if (!map[e.name]) map[e.name] = { name: e.name, emoji: e.emoji, count: 0, calories: 0 };
      map[e.name].count += 1;
      map[e.name].calories += e.calories || 0;
    });
    return Object.values(map).sort((a, b) => b.count - a.count).slice(0, 5);
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="card text-center" style={{ padding: 48 }}>
        <Activity size={32} style={{ color: 'var(--ink-faint)', marginBottom: 12 }} />
        <div style={{ fontSize: 'var(--fs-md)', color: 'var(--ink-soft)' }}>还没有训练数据</div>
        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-faint)', marginTop: 6 }}>记录第一次训练后，这里会自动生成统计</div>
      </div>
    );
  }

  return (
    <div className="animate-in">
      {/* 核心指标 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isDesktop ? 'repeat(4, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))',
          gap: isDesktop ? 14 : 12,
          marginBottom: isDesktop ? 18 : 16,
        }}
      >
        <StatTile icon={Activity} label="总训练" value={stats.total} unit="次" color="var(--accent)" />
        <StatTile icon={Flame} label="总消耗" value={stats.totalCalories} unit="kcal" color="var(--accent)" />
        <StatTile icon={Clock} label="有氧时长" value={stats.totalMinutes} unit="分" color="var(--accent-2)" />
        <StatTile icon={CalendarDays} label="连续" value={stats.streak} unit="天" color="var(--accent-2)" />
      </div>

      {/* 卡路里趋势 */}
      <div className="card mb-4" style={{ padding: isDesktop ? 20 : 22 }}>
        <TrendHeader title="消耗趋势" unit="kcal" range={range} setRange={setRange} />
        {trendEnd !== today && (
          <div
            className="mono"
            style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', marginBottom: 8 }}
          >
            上次训练是 {Number(latestDate.slice(5, 7))}月{Number(latestDate.slice(8, 10))}日，图表展示其前后 {range} 天
          </div>
        )}
        <TrendChart data={calTrend} color="var(--accent)" unit=" kcal" height={isDesktop ? 170 : 150} />
      </div>

      {/* 时长趋势 */}
      <div className="card mb-4" style={{ padding: isDesktop ? 20 : 22 }}>
        <TrendHeader title="有氧时长趋势" unit="分钟" />
        <TrendChart data={minTrend} color="var(--accent-2)" unit=" 分" height={isDesktop ? 150 : 130} />
      </div>

      {/* 星期分布 + 类型占比 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isDesktop ? '1fr auto' : '1fr',
          gap: isDesktop ? 14 : 12,
          marginBottom: isDesktop ? 18 : 16,
        }}
      >
        <div className="card" style={{ padding: isDesktop ? 20 : 22 }}>
          <ChartTitle>一周分布</ChartTitle>
          <BarChart data={weekdayData} color="var(--accent)" height={130} />
        </div>
        <div className="card" style={{ padding: isDesktop ? 20 : 22 }}>
          <ChartTitle>类型占比</ChartTitle>
          <div className="flex items-center gap-5 flex-wrap">
            <DonutChart
              segments={typeSegments}
              size={isDesktop ? 128 : 118}
              centerValue={stats.total}
              centerLabel="总次数"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {typeSegments.map((seg) => (
                <div key={seg.label} className="flex items-center gap-2">
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: seg.color }} />
                  <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)' }}>{seg.label}</span>
                  <span className="mono font-bold" style={{ fontSize: 'var(--fs-base)' }}>{seg.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 最常练的项目 */}
      {topExercises.length > 0 && (
        <div className="card" style={{ padding: isDesktop ? 20 : 22 }}>
          <ChartTitle>最常练的项目</ChartTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {topExercises.map((ex, index) => {
              const ratio = ex.count / topExercises[0].count;
              return (
                <div key={ex.name}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2" style={{ fontSize: 'var(--fs-base)' }}>
                      <span style={{ fontSize: 'var(--fs-emoji-sm)' }}>{ex.emoji}</span>
                      {ex.name}
                    </span>
                    <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>
                      {ex.count} 次{ex.calories > 0 && ` · ${ex.calories} kcal`}
                    </span>
                  </div>
                  <div style={{ height: 7, background: 'var(--line)', borderRadius: 4, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${ratio * 100}%`,
                        height: '100%',
                        background: index === 0 ? 'var(--accent)' : 'var(--accent-2)',
                        borderRadius: 4,
                        transition: 'width 0.5s var(--ease)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ChartTitle({ children }) {
  const isDesktop = useIsDesktop();
  return (
    <div className="display font-bold mb-3" style={{ fontSize: 'var(--fs-lg)' }}>
      {children}
    </div>
  );
}

function TrendHeader({ title, unit, range, setRange }) {
  const isDesktop = useIsDesktop();
  return (
    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
      <div className="display font-bold" style={{ fontSize: 'var(--fs-lg)' }}>
        {title}
        <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', marginLeft: 6, fontFamily: 'var(--font-mono)' }}>
          {unit}
        </span>
      </div>
      {range && setRange && (
        <div className="flex gap-1">
          {[7, 14, 30, 90].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className="mono"
              style={{
                padding: '5px 11px',
                borderRadius: 8,
                border: `1.5px solid ${range === r ? 'var(--accent)' : 'var(--line)'}`,
                background: range === r ? 'var(--accent-soft)' : 'transparent',
                color: range === r ? 'var(--accent)' : 'var(--ink-faint)',
                fontSize: 'var(--fs-xs)',
                fontWeight: range === r ? 700 : 500,
                minHeight: 34,
              }}
            >
              {r}天
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
