import { Link } from 'react-router-dom';
import { prefetchRoom } from '../lib/overview';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { ChevronRight } from '../icons';

/**
 * 房间卡片。
 *
 * 移动端靠近原生 App 的观感：大图标、大标题、充足留白、整块可点；
 * 桌面端收窄为紧凑一行，便于横向扫读。
 */
export default function RoomCard({ id, name, desc, emoji, color, colorSoft, path, preview }) {
  const isDesktop = useIsDesktop();

  // 悬停/触摸即开始预热该房间数据，点击后几乎瞬时打开
  const warm = () => prefetchRoom(id);

  return (
    <Link
      to={path}
      onMouseEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
      className="card block h-full"
      style={{
        padding: isDesktop ? 20 : 22,
        textDecoration: 'none',
        position: 'relative',
        overflow: 'hidden',
        transition: 'transform var(--duration-fast) var(--ease), box-shadow var(--duration-fast) var(--ease)',
      }}
    >
      {/* 顶部主题色条 */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 4,
          background: color,
          borderRadius: '18px 18px 0 0',
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: isDesktop ? 16 : 18, marginTop: 4 }}>
        <div
          style={{
            width: isDesktop ? 52 : 62,
            height: isDesktop ? 52 : 62,
            borderRadius: isDesktop ? 14 : 18,
            flexShrink: 0,
            background: colorSoft,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 'var(--fs-emoji-lg)',
          }}
        >
          {emoji}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            className="display font-bold"
            style={{
              fontSize: 'var(--fs-xl)',
              color: 'var(--ink)',
              lineHeight: 1.25,
            }}
          >
            {name}
          </div>
          {desc && (
            <div
              className="mt-0.5"
              style={{
                fontSize: 'var(--fs-sm)',
                color: 'var(--ink-soft)',
                lineHeight: 1.4,
              }}
            >
              {desc}
            </div>
          )}
          <div
            className="mono"
            style={{
              fontSize: 'var(--fs-xs)',
              color: 'var(--ink-faint)',
              minHeight: isDesktop ? 16 : 20,
              marginTop: isDesktop ? 8 : 10,
            }}
          >
            {preview === undefined ? (
              <div
                style={{
                  height: isDesktop ? 12 : 14,
                  width: '60%',
                  background: 'var(--line)',
                  borderRadius: 4,
                  opacity: 0.6,
                }}
              />
            ) : preview === null ? (
              <div style={{ height: isDesktop ? 12 : 14 }} />
            ) : (
              preview
            )}
          </div>
        </div>

        <div
          style={{
            width: isDesktop ? 34 : 38,
            height: isDesktop ? 34 : 38,
            borderRadius: '50%',
            flexShrink: 0,
            background: colorSoft,
            color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChevronRight size={isDesktop ? 17 : 20} strokeWidth={2.4} />
        </div>
      </div>
    </Link>
  );
}
