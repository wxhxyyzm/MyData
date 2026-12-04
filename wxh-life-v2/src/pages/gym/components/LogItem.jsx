import { useState } from 'react';
import { Flame, Pencil, Trash2 } from '../../../icons';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { useConfirm } from '../../../components/ConfirmDialog';
import { DEFAULT_LOCATION_PRESETS, MOOD_OPTIONS } from '../presets';

export default function LogItem({ entry, onDelete, onEdit }) {
  const isDesktop = useIsDesktop();
  const confirm = useConfirm();
  const [expanded, setExpanded] = useState(false);

  const note = entry.note || entry.extras?.note || '';
  const moodValue = entry.mood || entry.extras?.mood;
  const mood = MOOD_OPTIONS.find((item) => item.key === moodValue);
  const difficulty = entry.difficulty || entry.extras?.difficulty || 0;

  // 自定地点不在默认预设里，直接回退显示 key，避免出现空白的位置信息
  const locationKey = entry.location || entry.extras?.location;
  const locationPreset = locationKey
    ? DEFAULT_LOCATION_PRESETS.find((l) => l.key === locationKey)
    : null;
  const location = locationPreset
    ? `${locationPreset.emoji} ${locationPreset.label}`
    : (entry.extras?.customLocation || locationKey || '');

  const longNote = note.length > 90;

  const handleDelete = async () => {
    const detail = entry.type === 'cardio'
      ? `${entry.duration} 分钟`
      : `${entry.sets} 组 × ${entry.reps} 次`;
    const ok = await confirm({
      title: '删除训练记录',
      message: `确定删除「${entry.name}」（${detail}）吗？删除后无法恢复。`,
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;
    onDelete(entry.id);
  };

  const pad = isDesktop ? '14px 16px' : '16px 18px';

  return (
    <div style={{ padding: pad, borderBottom: '1px solid var(--line)' }}>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={{
            flex: 1,
            textAlign: 'left',
            background: 'none',
            border: 'none',
            padding: 0,
            minHeight: isDesktop ? 44 : 52,
            fontFamily: 'var(--font-body)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span style={{ fontSize: 'var(--fs-emoji-md)' }}>{entry.emoji}</span>
            <span
              className="truncate font-semibold"
              style={{ fontSize: 'var(--fs-md)', color: 'var(--ink)' }}
            >
              {entry.name}
            </span>
            {mood && <span style={{ fontSize: 'var(--fs-base)' }} title={mood.label}>{mood.emoji}</span>}
            {difficulty > 0 && (
              <span className="mono" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--accent)' }}>
                {'★'.repeat(difficulty)}
              </span>
            )}
          </div>
          <div
            className="mono mt-1"
            style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-soft)' }}
          >
            {entry.type === 'cardio' ? (
              <>
                {entry.duration} min
                {entry.calories > 0 && (
                  <>
                    {' · '}
                    <Flame size={11} style={{ display: 'inline', verticalAlign: '-1px', color: 'var(--accent)' }} />
                    {` ${entry.calories} kcal`}
                  </>
                )}
              </>
            ) : (
              <>{entry.sets} 组 × {entry.reps} 次</>
            )}
            {location && ` · ${location}`}
          </div>
        </button>

        {/* 编辑 / 删除：移动端保证 44px 触控区 */}
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() => onEdit(entry)}
            title="编辑"
            style={{
              background: 'none',
              border: 'none',
              borderRadius: 8,
              color: 'var(--ink-soft)',
              cursor: 'pointer',
              width: isDesktop ? 36 : 44,
              height: isDesktop ? 36 : 44,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Pencil size={isDesktop ? 14 : 16} />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            title="删除"
            style={{
              background: 'none',
              border: 'none',
              borderRadius: 8,
              color: 'var(--ink-soft)',
              cursor: 'pointer',
              width: isDesktop ? 36 : 44,
              height: isDesktop ? 36 : 44,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Trash2 size={isDesktop ? 14 : 16} />
          </button>
        </div>
      </div>

      {note && (
        <div
          style={{
            marginTop: 10,
            fontSize: 'var(--fs-sm)',
            lineHeight: 1.6,
            borderLeft: '2px solid var(--accent-soft)',
            color: 'var(--ink-soft)',
            paddingLeft: 10,
          }}
        >
          {expanded || !longNote ? note : `${note.slice(0, 60)}...`}
          {longNote && (
            <button
              type="button"
              className="mono"
              style={{
                marginLeft: 8,
                fontSize: 'var(--fs-xs)',
                color: 'var(--accent)',
                background: 'none',
                border: 'none',
                padding: 0,
              }}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? '收起' : '展开'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
