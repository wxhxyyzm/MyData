import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Clock, Dumbbell, Flame, Heart, Plus, X } from '../../../icons';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { todayStr } from '../../../lib/utils';
import ExtraFields from '../components/ExtraFields';
import { CARDIO_PRESETS, STRENGTH_PRESETS, emptyExtras } from '../presets';

// ─────────────────────────────────────────────────────────────
// 快速记录
//
// 设计目标：把「打开 → 保存」压到最短。
//   1. 常用项目按历史频次自动排到最前
//   2. 只保留一个必填核心数值（有氧=时长，无氧=组数×次数）
//   3. 卡路里按项目的 caloriesPerMin 自动估算，可一键覆盖
//   4. 心情 / 难度 / 场地 / 笔记 收进「更多」，不占主流程
// ─────────────────────────────────────────────────────────────

const QUICK_MINUTES = [20, 30, 40, 50, 60];
const QUICK_SETS = [3, 4, 5];
const QUICK_REPS = [10, 12, 15];

export default function TodayView({ entries, custom, onAdd, onAddCustomPreset }) {
  const isDesktop = useIsDesktop();
  const [mode, setMode] = useState('cardio');
  const today = todayStr();
  const todayEntries = entries.filter((entry) => entry.date === today);
  const todayCalories = todayEntries.reduce((sum, entry) => sum + (entry.calories || 0), 0);
  const todayMinutes = todayEntries.filter((e) => e.type === 'cardio').reduce((s, e) => s + (e.duration || 0), 0);

  // 按历史频次给项目排序，常用的永远在最前面
  const frequency = useMemo(() => {
    const counts = {};
    entries.forEach((e) => {
      if (!e.name) return;
      counts[e.name] = (counts[e.name] || 0) + 1;
    });
    return counts;
  }, [entries]);

  const sortByUsage = (list) => [...list].sort((a, b) => (frequency[b.name] || 0) - (frequency[a.name] || 0));

  return (
    <div className="animate-in">
      {/* 桌面端：左侧记录表单 + 右侧今日概览，避免单列拉宽后下方大片留白 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isDesktop ? 'minmax(0, 1.55fr) minmax(0, 1fr)' : '1fr',
          gap: isDesktop ? 18 : 0,
          alignItems: 'start',
        }}
      >
        <div style={{ order: isDesktop ? 1 : 2 }}>
          {/* 有氧 / 无氧 切换 */}
          <div
            className="flex gap-1"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--line)',
              borderRadius: 14,
              padding: 4,
              marginBottom: isDesktop ? 16 : 14,
            }}
          >
            {[
              { id: 'cardio', label: '有氧', Icon: Heart },
              { id: 'strength', label: '无氧', Icon: Dumbbell },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className="flex items-center justify-center gap-1.5"
                style={{
                  flex: 1,
                  padding: '11px 0',
                  borderRadius: 10,
                  border: 'none',
                  background: mode === id ? 'var(--accent-soft)' : 'transparent',
                  color: mode === id ? 'var(--accent)' : 'var(--ink-faint)',
                  fontSize: 'var(--fs-base)',
                  fontWeight: mode === id ? 700 : 500,
                  minHeight: 44,
                }}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>

          {mode === 'cardio' ? (
            <CardioFastForm
              entries={entries}
              custom={custom}
              onAdd={onAdd}
              onAddCustomPreset={onAddCustomPreset}
              sortByUsage={sortByUsage}
            />
          ) : (
            <StrengthFastForm
              custom={custom}
              onAdd={onAdd}
              onAddCustomPreset={onAddCustomPreset}
              sortByUsage={sortByUsage}
            />
          )}
        </div>

        <div style={{ order: isDesktop ? 2 : 1 }}>
          <TodaySummary
            count={todayEntries.length}
            minutes={todayMinutes}
            calories={todayCalories}
            entries={todayEntries}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * 表单分区：把「选项目 / 时长 / 消耗」切成有标签、有分隔线的段落。
 * 之前三块内容平铺在同一张卡片里，视觉上糊成一片，是这个页面显乱的主因。
 */
function FormSection({ label, hint, children, last = false }) {
  const isDesktop = useIsDesktop();
  return (
    <section
      style={{
        paddingBottom: last ? 0 : isDesktop ? 18 : 20,
        marginBottom: last ? 0 : isDesktop ? 18 : 20,
        borderBottom: last ? 'none' : '1px dashed var(--line)',
      }}
    >
      <div className="flex items-baseline justify-between mb-3">
        <span
          className="label"
          style={{ color: 'var(--ink-faint)' }}
        >
          {label}
        </span>
        {hint && (
          <span style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)' }}>{hint}</span>
        )}
      </div>
      {children}
    </section>
  );
}

/** 数值步进器：−  30 分钟  ＋ */
function Stepper({ value, onChange, unit, quick, placeholder = '—' }) {
  const isDesktop = useIsDesktop();
  const step = (delta) => onChange(String(Math.max(0, (parseFloat(value) || 0) + delta)));

  const roundBtn = {
    width: isDesktop ? 40 : 46,
    height: isDesktop ? 40 : 46,
    minHeight: 0,
    padding: 0,
    borderRadius: 12,
    border: '1.5px solid var(--line)',
    background: 'var(--bg-card)',
    color: 'var(--ink-soft)',
    fontSize: 'var(--fs-xl)',
    fontWeight: 600,
    lineHeight: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  };

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => step(-5)} style={roundBtn} aria-label="减 5">
        −
      </button>

      <div
        className="flex flex-1 items-baseline justify-center gap-1.5"
        style={{
          background: 'var(--bg)',
          border: '1.5px solid var(--line)',
          borderRadius: 14,
          padding: isDesktop ? '9px 12px' : '11px 12px',
          minWidth: 0,
        }}
      >
        <input
          className="mono"
          type="number"
          inputMode="numeric"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            width: isDesktop ? 66 : 78,
            fontSize: 'var(--fs-2xl)',
            fontWeight: 700,
            textAlign: 'right',
            fontFamily: 'var(--font-mono)',
            border: 'none',
            background: 'transparent',
            color: 'var(--ink)',
            outline: 'none',
            padding: 0,
          }}
        />
        <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)', fontWeight: 600 }}>{unit}</span>
      </div>

      <button type="button" onClick={() => step(5)} style={roundBtn} aria-label="加 5">
        +
      </button>

      {quick?.length > 0 && (
        <div className="hidden md:flex gap-1.5" style={{ flexShrink: 0 }}>
          {quick.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onChange(String(q))}
              className="mono"
              style={{
                padding: '9px 11px',
                borderRadius: 10,
                border: '1.5px solid var(--line)',
                background: 'transparent',
                color: 'var(--ink-faint)',
                fontSize: 'var(--fs-xs)',
                minHeight: 40,
              }}
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TodaySummary({ count, minutes, calories, entries = [] }) {
  const isDesktop = useIsDesktop();
  return (
    <div
      className="card relative overflow-hidden"
      style={{ padding: isDesktop ? 20 : 22, height: isDesktop ? '100%' : undefined }}
    >
      <div
        className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-10"
        style={{ background: 'var(--accent)', transform: 'translate(40%, -40%)' }}
      />
      <div className="relative">
        <div className="label mb-2" style={{ color: 'var(--ink-faint)' }}>
          Today · 今日
        </div>
        <div className="flex items-baseline gap-2">
          <span className="display font-bold" style={{ fontSize: 'var(--fs-3xl)', lineHeight: 1 }}>
            {count}
          </span>
          <span style={{ fontSize: 'var(--fs-base)', color: 'var(--ink-soft)' }}>次训练</span>
        </div>
        <div
          className="flex items-center gap-4 mt-3 flex-wrap"
          style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)' }}
        >
          {minutes > 0 && (
            <span className="flex items-center gap-1">
              <Clock size={15} style={{ color: 'var(--accent-2)' }} />
              <span className="mono font-semibold">{minutes}</span> 分钟
            </span>
          )}
          {calories > 0 && (
            <span className="flex items-center gap-1">
              <Flame size={15} style={{ color: 'var(--accent)' }} />
              <span className="mono font-semibold">{calories}</span> kcal
            </span>
          )}
          {count === 0 && <span style={{ color: 'var(--ink-faint)' }}>今天还没有记录</span>}
        </div>

        {/* 桌面端窄栏：把今天已记录的项目列出来，让右栏不至于空荡 */}
        {isDesktop && entries.length > 0 && (
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--line)', display: 'grid', gap: 10 }}>
            <div className="label" style={{ color: 'var(--ink-faint)' }}>
              今日明细
            </div>
            {entries.map((entry, index) => (
              <div key={entry.id ?? index} className="flex items-center gap-2">
                <span style={{ fontSize: 'var(--fs-emoji-sm)' }}>{entry.emoji || '🏃'}</span>
                <span className="flex-1 truncate" style={{ fontSize: 'var(--fs-sm)', fontWeight: 500 }}>{entry.name}</span>
                <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}>
                  {entry.type === 'cardio'
                    ? `${entry.duration}min`
                    : `${entry.sets}×${entry.reps}`}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* 今天还没练：不放长句占位（会撑出一块空白），改成一眼能扫的提示 */}
        {isDesktop && entries.length === 0 && (
          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: '1px solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 'var(--fs-xs)',
              color: 'var(--ink-faint)',
            }}
          >
            <Plus size={14} />
            左侧选项目和时长，点保存即可
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 有氧：选项目 → 时长 → 保存 ───────────────────────────── */

function CardioFastForm({ custom, onAdd, onAddCustomPreset, sortByUsage }) {
  const isDesktop = useIsDesktop();
  const allPresets = useMemo(
    () => sortByUsage([...CARDIO_PRESETS, ...(custom?.cardio || [])]),
    [custom, sortByUsage],
  );
  const [selectedId, setSelectedId] = useState(null);
  const selected = useMemo(
    () => allPresets.find((p) => p.name === selectedId) || allPresets[0],
    [allPresets, selectedId],
  );

  const [duration, setDuration] = useState('');
  const [caloriesOverride, setCaloriesOverride] = useState(null);
  const [showAddPreset, setShowAddPreset] = useState(false);
  const [newName, setNewName] = useState('');
  const [extras, setExtras] = useState(emptyExtras());
  const [showMore, setShowMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const minutes = parseFloat(duration) || 0;
  // 按项目自带系数估算卡路里
  const estimate = Math.round(minutes * (selected?.caloriesPerMin || 8));
  const calories = caloriesOverride ?? (minutes > 0 ? estimate : 0);
  const canSubmit = minutes > 0 && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onAdd({
        type: 'cardio',
        name: selected.name,
        emoji: selected.emoji || '🏃',
        duration: minutes,
        calories,
        date: todayStr(),
        ...extras,
      });
      setDuration('');
      setCaloriesOverride(null);
      setExtras(emptyExtras());
      setShowMore(false);
    } finally {
      setSubmitting(false);
    }
  };

  const commitPreset = async () => {
    const name = newName.trim();
    if (!name) return;
    await onAddCustomPreset('cardio', { name, emoji: '🏃', caloriesPerMin: 8 });
    setSelectedId(name);
    setNewName('');
    setShowAddPreset(false);
  };

  return (
    <div className="card animate-in" style={{ padding: isDesktop ? 22 : 22 }}>
      {/* 1. 选项目 */}
      <FormSection label="选项目" hint={`估算 ${selected?.caloriesPerMin || 8} kcal/分钟`}>
        <div className="flex flex-wrap gap-2">
          {allPresets.map((preset) => {
            const active = selected?.name === preset.name;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => setSelectedId(preset.name)}
                className="flex items-center gap-1.5"
                style={{
                  padding: isDesktop ? '8px 13px' : '10px 15px',
                  borderRadius: 12,
                  border: `1.5px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                  background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                  color: active ? 'var(--accent)' : 'var(--ink)',
                  fontSize: 'var(--fs-base)',
                  fontWeight: active ? 700 : 500,
                  minHeight: isDesktop ? 40 : 46,
                }}
              >
                <span style={{ fontSize: 'var(--fs-md)' }}>{preset.emoji}</span>
                {preset.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAddPreset(true)}
            className="flex items-center gap-1"
            style={{
              padding: isDesktop ? '8px 13px' : '10px 15px',
              borderRadius: 12,
              border: '1.5px dashed var(--line)',
              background: 'transparent',
              color: 'var(--ink-faint)',
              fontSize: 'var(--fs-base)',
              minHeight: isDesktop ? 40 : 46,
            }}
          >
            <Plus size={15} /> 新项目
          </button>
        </div>

        {showAddPreset && (
          <div className="mt-3 flex gap-2" style={{ padding: 12, background: 'var(--bg)', borderRadius: 12, border: '1px dashed var(--line)' }}>
            <input
              className="input"
              style={{ flex: 1, fontSize: 'var(--fs-input)' }}
              placeholder="项目名称，例如：椭圆机"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && commitPreset()}
            />
            <button type="button" className="btn-ghost" style={{ minHeight: 44 }} onClick={commitPreset}>添加</button>
            <button type="button" onClick={() => setShowAddPreset(false)} style={{ border: 'none', background: 'transparent', padding: '0 4px' }}>
              <X size={18} style={{ color: 'var(--ink-faint)' }} />
            </button>
          </div>
        )}
      </FormSection>

      {/* 2. 时长 */}
      <FormSection label="练了多久">
        <Stepper
          value={duration}
          onChange={(v) => { setDuration(v); setCaloriesOverride(null); }}
          unit="分钟"
          quick={QUICK_MINUTES}
        />
      </FormSection>

      {/* 3. 卡路里（自动估算，可覆盖） */}
      <FormSection label="消耗估算" hint="可手动修正" last>
        <div style={{ padding: '12px 14px', background: 'var(--accent-soft)', borderRadius: 12 }}>
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5" style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)' }}>
              <Flame size={16} style={{ color: 'var(--accent)' }} />
              按项目系数推算
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <input
                className="mono"
                type="number"
                inputMode="numeric"
                value={calories || ''}
                onChange={(e) => setCaloriesOverride(e.target.value === '' ? null : parseInt(e.target.value, 10) || 0)}
                style={{
                  width: 74,
                  fontSize: 'var(--fs-input)',
                  fontWeight: 700,
                  textAlign: 'right',
                  border: 'none',
                  borderBottom: '1.5px solid var(--accent)',
                  background: 'transparent',
                  color: 'var(--ink)',
                  outline: 'none',
                  padding: '2px 0',
                }}
              />
              <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}>kcal</span>
            </span>
          </div>
        </div>
      </FormSection>

      {/* 更多选项（折叠） */}
      <div style={{ marginTop: isDesktop ? 16 : 18 }}>
        <MoreToggle show={showMore} onClick={() => setShowMore(!showMore)} hasContent={
          extras.mood || extras.difficulty || extras.location || extras.note
        } />
        {showMore && <ExtraFields extras={extras} setExtras={setExtras} custom={custom} onAddCustomPreset={onAddCustomPreset} />}

        <SaveButton onClick={submit} disabled={!canSubmit} submitting={submitting} />
      </div>
    </div>
  );
}

/* ── 无氧：选动作 → 组数×次数 → 保存 ─────────────────────── */

function StrengthFastForm({ custom, onAdd, onAddCustomPreset, sortByUsage }) {
  const isDesktop = useIsDesktop();
  const allPresets = useMemo(
    () => sortByUsage([...STRENGTH_PRESETS, ...(custom?.strength || [])]),
    [custom, sortByUsage],
  );
  const [selectedId, setSelectedId] = useState(null);
  const selected = useMemo(
    () => allPresets.find((p) => p.name === selectedId) || allPresets[0],
    [allPresets, selectedId],
  );

  const [sets, setSets] = useState('');
  const [reps, setReps] = useState('');
  const [showAddPreset, setShowAddPreset] = useState(false);
  const [newName, setNewName] = useState('');
  const [extras, setExtras] = useState(emptyExtras());
  const [showMore, setShowMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = parseInt(sets, 10) > 0 && parseInt(reps, 10) > 0 && !submitting;
  const total = (parseInt(sets, 10) || 0) * (parseInt(reps, 10) || 0);

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onAdd({
        type: 'strength',
        name: selected.name,
        emoji: selected.emoji || '💪',
        sets: parseInt(sets, 10),
        reps: parseInt(reps, 10),
        calories: 0,
        date: todayStr(),
        ...extras,
      });
      setSets('');
      setReps('');
      setExtras(emptyExtras());
      setShowMore(false);
    } finally {
      setSubmitting(false);
    }
  };

  const commitPreset = async () => {
    const name = newName.trim();
    if (!name) return;
    await onAddCustomPreset('strength', { name, emoji: '💪' });
    setSelectedId(name);
    setNewName('');
    setShowAddPreset(false);
  };

  const numBtn = (value, current, setter, suffix) => (
    <button
      key={value}
      type="button"
      onClick={() => setter(String(value))}
      className="mono"
      style={{
        padding: isDesktop ? '9px 15px' : '11px 17px',
        borderRadius: 10,
        border: `1.5px solid ${parseInt(current, 10) === value ? 'var(--accent)' : 'var(--line)'}`,
        background: parseInt(current, 10) === value ? 'var(--accent-soft)' : 'transparent',
        color: parseInt(current, 10) === value ? 'var(--accent)' : 'var(--ink-soft)',
        fontSize: 'var(--fs-sm)',
        fontWeight: parseInt(current, 10) === value ? 700 : 500,
        minHeight: isDesktop ? 42 : 48,
      }}
    >
      {value}{suffix}
    </button>
  );

  return (
    <div className="card animate-in" style={{ padding: isDesktop ? 22 : 22 }}>
      <FormSection label="选动作">
        <div className="flex flex-wrap gap-2">
          {allPresets.map((preset) => {
            const active = selected?.name === preset.name;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => setSelectedId(preset.name)}
                className="flex items-center gap-1.5"
                style={{
                  padding: isDesktop ? '8px 13px' : '10px 15px',
                  borderRadius: 12,
                  border: `1.5px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                  background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                  color: active ? 'var(--accent)' : 'var(--ink)',
                  fontSize: 'var(--fs-base)',
                  fontWeight: active ? 700 : 500,
                  minHeight: isDesktop ? 40 : 46,
                }}
              >
                <span style={{ fontSize: 'var(--fs-md)' }}>{preset.emoji}</span>
                {preset.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAddPreset(true)}
            className="flex items-center gap-1"
            style={{
              padding: isDesktop ? '8px 13px' : '10px 15px',
              borderRadius: 12,
              border: '1.5px dashed var(--line)',
              background: 'transparent',
              color: 'var(--ink-faint)',
              fontSize: 'var(--fs-base)',
              minHeight: isDesktop ? 40 : 46,
            }}
          >
            <Plus size={15} /> 新动作
          </button>
        </div>

        {showAddPreset && (
          <div className="mt-3 flex gap-2" style={{ padding: 12, background: 'var(--bg)', borderRadius: 12, border: '1px dashed var(--line)' }}>
            <input
              className="input"
              style={{ flex: 1, fontSize: 'var(--fs-input)' }}
              placeholder="动作名称，例如：硬拉"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && commitPreset()}
            />
            <button type="button" className="btn-ghost" style={{ minHeight: 44 }} onClick={commitPreset}>添加</button>
            <button type="button" onClick={() => setShowAddPreset(false)} style={{ border: 'none', background: 'transparent', padding: '0 4px' }}>
              <X size={18} style={{ color: 'var(--ink-faint)' }} />
            </button>
          </div>
        )}
      </FormSection>

      {/* 组数 × 次数 */}
      <FormSection
        label="组数 × 每组次数"
        hint={total > 0 ? `总 ${total} 次` : undefined}
        last
      >
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <input
              className="input mono"
              type="number"
              inputMode="numeric"
              placeholder="0"
              value={sets}
              onChange={(e) => setSets(e.target.value)}
              style={{ fontSize: 'var(--fs-num-sm)', fontWeight: 700, textAlign: 'center', fontFamily: 'var(--font-mono)' }}
            />
            <div className="mono text-center mt-1" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)' }}>组</div>
          </div>
          <span style={{ fontSize: 'var(--fs-lg)', color: 'var(--ink-faint)' }}>×</span>
          <div className="flex-1">
            <input
              className="input mono"
              type="number"
              inputMode="numeric"
              placeholder="0"
              value={reps}
              onChange={(e) => setReps(e.target.value)}
              style={{ fontSize: 'var(--fs-num-sm)', fontWeight: 700, textAlign: 'center', fontFamily: 'var(--font-mono)' }}
            />
            <div className="mono text-center mt-1" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)' }}>次 / 组</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          {QUICK_SETS.map((v) => numBtn(v, sets, setSets, ' 组'))}
          <span style={{ width: 1, background: 'var(--line)', margin: '0 4px' }} />
          {QUICK_REPS.map((v) => numBtn(v, reps, setReps, ' 次'))}
        </div>
      </FormSection>

      <div style={{ marginTop: isDesktop ? 16 : 18 }}>
        <MoreToggle show={showMore} onClick={() => setShowMore(!showMore)} hasContent={
          extras.mood || extras.difficulty || extras.location || extras.note
        } />
        {showMore && <ExtraFields extras={extras} setExtras={setExtras} custom={custom} onAddCustomPreset={onAddCustomPreset} />}

        <SaveButton onClick={submit} disabled={!canSubmit} submitting={submitting} />
      </div>
    </div>
  );
}

/* ── 共用小组件 ───────────────────────────────────────────── */

function MoreToggle({ show, onClick, hasContent }) {
  const isDesktop = useIsDesktop();
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-1 w-full"
      style={{
        padding: isDesktop ? '10px 0' : '12px 0',
        marginBottom: 14,
        border: 'none',
        borderTop: '1px dashed var(--line)',
        background: 'transparent',
        color: show || hasContent ? 'var(--accent)' : 'var(--ink-faint)',
        fontSize: 'var(--fs-sm)',
        minHeight: isDesktop ? 42 : 48,
      }}
    >
      {show ? <>收起更多信息 <ChevronUp size={15} /></> : <>心情 / 难度 / 场地 / 笔记 <ChevronDown size={15} /></>}
    </button>
  );
}

function SaveButton({ onClick, disabled, submitting }) {
  const isDesktop = useIsDesktop();
  return (
    <button
      type="button"
      className="btn-primary w-full"
      onClick={onClick}
      disabled={disabled}
      style={{ minHeight: isDesktop ? 50 : 54, fontSize: 'var(--fs-md)' }}
    >
      <Check size={18} />
      {submitting ? '保存中…' : '保存这次训练'}
    </button>
  );
}
