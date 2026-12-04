import { useState } from 'react';
import { Check, X } from '../../../icons';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { DEFAULT_LOCATION_PRESETS, MOOD_OPTIONS } from '../presets';
import { sheetScroll, useKeyboardInset } from '../../../lib/mobile';

export default function EditEntryModal({ entry, custom, onClose, onSave }) {
  const [duration, setDuration] = useState(String(entry.duration || ''));
  const [calories, setCalories] = useState(String(entry.calories || ''));
  const [sets, setSets] = useState(String(entry.sets || ''));
  const [reps, setReps] = useState(String(entry.reps || ''));
  const [date, setDate] = useState(entry.date || '');
  const [mood, setMood] = useState(entry.mood || null);
  const [difficulty, setDifficulty] = useState(entry.difficulty || 0);
  const [location, setLocation] = useState(entry.location || null);
  const [note, setNote] = useState(entry.note || entry.extras?.note || '');
  const isDesktop = useIsDesktop();
  // 手机端键盘弹起时把抽屉顶上去，挡住输入框就不再发生
  const kbInset = useKeyboardInset(isDesktop);
  // 抽屉可用高度要扣掉键盘，否则会被顶出屏幕上方
  const maxSheetHeight = isDesktop ? '88vh' : kbInset ? `calc(92vh - ${kbInset}px)` : '92vh';

  const allLocations = [...DEFAULT_LOCATION_PRESETS, ...(custom?.locations || [])];

  const handleSave = () => {
    const patch = { date, mood, difficulty, location, note };
    if (entry.type === 'cardio') {
      patch.duration = parseFloat(duration) || 0;
      patch.calories = parseInt(calories) || 0;
    } else {
      patch.sets = parseInt(sets) || 0;
      patch.reps = parseInt(reps) || 0;
    }
    onSave({ ...entry, ...patch });
  };

  const labelStyle = { color: 'var(--ink-faint)' };
  const gapY = isDesktop ? 20 : 24;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/30 sm:items-center"
      style={{ padding: isDesktop ? 16 : 0, paddingBottom: kbInset || undefined }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-y-auto animate-in"
        style={{
          background: 'var(--bg)',
          borderRadius: isDesktop ? '20px' : '20px 20px 0 0',
          maxHeight: maxSheetHeight,
          ...sheetScroll,
          padding: isDesktop ? 20 : '18px 18px calc(18px + env(safe-area-inset-bottom, 0px))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 手机端抽屉顶部小横条 */}
        {!isDesktop && (
          <div
            style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--line)', margin: '0 auto 14px' }}
            aria-hidden
          />
        )}

        {/* Header */}
        <div className="flex items-center justify-between" style={{ marginBottom: gapY }}>
          <div style={{ minWidth: 0 }}>
            <div className="label" style={{ ...labelStyle, marginBottom: 2 }}>Edit</div>
            <div className="display font-bold flex items-center gap-2" style={{ fontSize: 'var(--fs-xl)' }}>
              <span>{entry.emoji}</span>
              <span className="truncate">{entry.name}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="关闭"
            style={{
              width: isDesktop ? 36 : 40,
              height: isDesktop ? 36 : 40,
              borderRadius: '50%',
              background: 'var(--bg-card)',
              border: '1px solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--ink-soft)',
              flexShrink: 0,
            }}
          >
            <X size={isDesktop ? 18 : 20} />
          </button>
        </div>

        {/* Type-specific fields */}
        {entry.type === 'cardio' ? (
          <div className="grid grid-cols-2" style={{ gap: isDesktop ? 16 : 14, marginBottom: gapY }}>
            <Field label="时长 (分钟)" isDesktop={isDesktop}>
              <input className="input mono" type="number" inputMode="decimal" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </Field>
            <Field label="卡路里" isDesktop={isDesktop}>
              <input className="input mono" type="number" inputMode="decimal" value={calories} onChange={(e) => setCalories(e.target.value)} />
            </Field>
          </div>
        ) : (
          <div className="grid grid-cols-2" style={{ gap: isDesktop ? 16 : 14, marginBottom: gapY }}>
            <Field label="组数" isDesktop={isDesktop}>
              <input className="input mono" type="number" inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} />
            </Field>
            <Field label="每组次数" isDesktop={isDesktop}>
              <input className="input mono" type="number" inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
            </Field>
          </div>
        )}

        {/* Date */}
        <div style={{ marginBottom: gapY }}>
          <Field label="日期" isDesktop={isDesktop}>
            <input className="input mono" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        {/* Mood */}
        <div style={{ marginBottom: gapY }}>
          <label className="label block mb-2" style={labelStyle}>心情 · 可选</label>
          <div className="flex" style={{ gap: isDesktop ? 8 : 10 }}>
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.key}
                onClick={() => setMood(mood === m.key ? null : m.key)}
                style={{
                  flex: 1,
                  minHeight: isDesktop ? 56 : 64,
                  padding: '8px 4px',
                  border: `1.5px solid ${mood === m.key ? 'var(--ink)' : 'var(--line)'}`,
                  borderRadius: 12,
                  background: mood === m.key ? 'var(--ink)' : 'var(--bg-card)',
                  color: mood === m.key ? 'var(--bg)' : 'var(--ink)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isDesktop ? 3 : 4,
                  transition: 'all 0.15s ease',
                }}
              >
                <span style={{ fontSize: 'var(--fs-emoji-md)' }}>{m.emoji}</span>
                <span style={{ fontSize: 'var(--fs-2xs)', fontFamily: 'var(--font-body)' }}>{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Difficulty */}
        <div style={{ marginBottom: gapY }}>
          <label className="label block mb-2" style={labelStyle}>难度 · 可选</label>
          <div className="flex items-center" style={{ gap: isDesktop ? 2 : 8 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => setDifficulty(difficulty === n ? 0 : n)}
                aria-label={`难度 ${n}`}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: isDesktop ? 4 : 6,
                  cursor: 'pointer',
                  fontSize: 'var(--fs-2xl)',
                  lineHeight: 1,
                  filter: n <= difficulty ? 'none' : 'grayscale(1) opacity(0.3)',
                  transition: 'filter 0.15s ease',
                }}
              >
                ⭐
              </button>
            ))}
            {difficulty > 0 && (
              <span className="mono ml-1" style={{ color: 'var(--ink-soft)', fontSize: 'var(--fs-xs)' }}>
                {['', '很轻松', '轻松', '适中', '困难', '极限'][difficulty]}
              </span>
            )}
          </div>
        </div>

        {/* Location */}
        {allLocations.length > 0 && (
          <div style={{ marginBottom: gapY }}>
            <label className="label block mb-2" style={labelStyle}>场地 · 可选</label>
            <div className="flex flex-wrap" style={{ gap: isDesktop ? 8 : 10 }}>
              {allLocations.map((loc) => (
                <button
                  key={loc.key}
                  className={`chip ${location === loc.key ? 'active' : ''}`}
                  onClick={() => setLocation(location === loc.key ? null : loc.key)}
                  style={isDesktop ? undefined : { fontSize: 'var(--fs-base)', padding: '11px 16px' }}
                >
                  {loc.emoji} {loc.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Note */}
        <div style={{ marginBottom: gapY }}>
          <label className="label block mb-2" style={labelStyle}>备注 · 可选</label>
          <textarea
            className="input"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="今天状态不错..."
            style={{ resize: 'vertical', minHeight: isDesktop ? 72 : 90 }}
          />
        </div>

        <div className="flex" style={{ gap: 12 }}>
          <button className="btn-ghost flex-1" onClick={onClose} style={{ minHeight: isDesktop ? 46 : 52 }}>
            取消
          </button>
          <button className="btn-primary flex-[2]" onClick={handleSave} style={{ minHeight: isDesktop ? 46 : 52 }}>
            <Check size={isDesktop ? 15 : 17} /> 保存修改
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, isDesktop, children }) {
  return (
    <div>
      <label
        className="label block"
        style={{ color: 'var(--ink-faint)', marginBottom: isDesktop ? 4 : 6 }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}
