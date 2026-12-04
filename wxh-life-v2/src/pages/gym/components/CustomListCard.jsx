import { useState } from 'react';
import { X } from '../../../icons';
import { useIsDesktop } from '../../../hooks/useMediaQuery';
import { useConfirm } from '../../../components/ConfirmDialog';

export default function CustomListCard({ title, items, empty, onChange }) {
  const isDesktop = useIsDesktop();

  return (
    <div className="card" style={{ padding: isDesktop ? 20 : 18 }}>
      <div className="flex items-baseline justify-between mb-3">
        <div className="display font-semibold" style={{ fontSize: 'var(--fs-md)' }}>{title}</div>
        <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>{items.length} 项</span>
      </div>
      {items.length === 0 ? (
        <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', lineHeight: 1.7 }}>{empty}</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {items.map((item, index) => (
            <Chip
              key={`${item.name || item.label}-${index}`}
              item={item}
              isDesktop={isDesktop}
              onRemove={() => onChange(items.filter((_, i) => i !== index))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ item, isDesktop, onRemove }) {
  const confirm = useConfirm();

  const handleClick = async () => {
    const ok = await confirm({
      title: '移除预设',
      message: `确定从「${item.name || item.label}」预设中移除它吗？`,
      confirmText: '移除',
      danger: true,
    });
    if (!ok) return;
    onRemove();
  };

  // 手机上把可点区域放大到 40×36，视觉上仍是小圆点（外层透明按钮 + 内层圆圈）
  const dotSize = isDesktop ? 22 : 26;

  return (
    <div
      className="flex items-center"
      style={{
        background: 'var(--bg)',
        border: '1px solid var(--line)',
        borderRadius: 999,
        paddingLeft: isDesktop ? 12 : 14,
        paddingRight: isDesktop ? 3 : 2,
        paddingTop: isDesktop ? 4 : 5,
        paddingBottom: isDesktop ? 4 : 5,
        gap: isDesktop ? 6 : 7,
      }}
    >
      <span style={{ fontSize: 'var(--fs-base)' }}>{item.emoji}</span>
      <span style={{ fontSize: 'var(--fs-base)', fontWeight: 500 }}>{item.name || item.label}</span>
      <button
        type="button"
        onClick={handleClick}
        title="删除"
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          padding: 0,
          width: isDesktop ? dotSize : 40,
          height: isDesktop ? dotSize : 36,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            width: dotSize,
            height: dotSize,
            borderRadius: '50%',
            background: 'transparent',
            color: 'var(--ink-faint)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.15s ease',
          }}
        >
          <X size={isDesktop ? 12 : 14} />
        </span>
      </button>
    </div>
  );
}
