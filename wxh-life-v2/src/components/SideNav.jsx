import { Link, useLocation } from 'react-router-dom';
import { Database, LogOut } from '../icons';
import { NAV_ITEMS } from '../lib/rooms';
import { useAuth } from '../hooks/useAuth';

/**
 * 桌面端侧边导航。
 * 移动端由 BottomTabBar 承担，这里只在 md 以上渲染。
 */
export default function SideNav({ active, onBackup }) {
  const location = useLocation();
  const { logout } = useAuth();
  const pathname = location.pathname;

  const isActive = (path) => pathname === path || pathname.startsWith(`${path}/`);

  return (
    <aside
      className="hidden md:flex md:flex-col"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        width: 'var(--sidebar-w)',
        background: 'var(--bg-card)',
        borderRight: '1px solid var(--line)',
        zIndex: 40,
      }}
    >
      {/* 品牌区 */}
      <div style={{ padding: '24px 20px 20px', borderBottom: '1px solid var(--line)' }}>
        <div className="display font-extrabold" style={{ fontSize: 'var(--fs-xl)', lineHeight: 1.25 }}>
          WXH 的数据空间
        </div>
        <div className="mono mt-1" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', letterSpacing: '0.08em' }}>
          PRIVATE SPACE
        </div>
      </div>

      {/* 导航项 */}
      <nav style={{ flex: 1, padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {NAV_ITEMS.map((item) => {
          const isCurrent = isActive(item.path);
          return (
            <Link
              key={item.id}
              to={item.path}
              aria-current={isCurrent ? 'page' : undefined}
              className="flex items-center gap-2.5"
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                textDecoration: 'none',
                fontSize: 'var(--fs-sm)',
                fontWeight: isCurrent ? 700 : 500,
                color: isCurrent ? 'var(--accent)' : 'var(--ink-soft)',
                background: isCurrent ? 'var(--accent-soft)' : 'transparent',
                transition: 'background var(--duration-fast) var(--ease), color var(--duration-fast) var(--ease)',
                minHeight: 44,
              }}
            >
              <span style={{ fontSize: 'var(--fs-emoji-sm)', lineHeight: 1 }}>{item.emoji}</span>
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* 底部操作 */}
      <div style={{ padding: '12px 12px 16px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {onBackup && (
          <button
            type="button"
            onClick={onBackup}
            className="flex items-center gap-2"
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              border: '1px solid var(--line)',
              background: 'transparent',
              color: 'var(--ink-soft)',
              fontSize: 'var(--fs-xs)',
              fontWeight: 600,
              minHeight: 40,
            }}
          >
            <Database size={15} />
            数据备份
          </button>
        )}
        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-2"
          style={{
            padding: '9px 12px',
            borderRadius: 10,
            border: '1px solid var(--line)',
            background: 'transparent',
            color: 'var(--ink-faint)',
            fontSize: 'var(--fs-xs)',
            fontWeight: 600,
            minHeight: 40,
          }}
        >
          <LogOut size={15} />
          登出
        </button>
      </div>
    </aside>
  );
}
