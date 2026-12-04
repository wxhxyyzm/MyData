import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import BottomTabBar from './BottomTabBar';
import SideNav from './SideNav';
import TopBar from './TopBar';
import { useIsDesktop } from '../hooks/useMediaQuery';

/**
 * 统一页面外壳，负责响应式布局：
 *
 *   桌面（>=768px）：左侧固定 SideNav，内容区顶部显示页内分段导航
 *   移动（ <768px）：顶部 TopBar + 底部 BottomTabBar
 *
 * 房间主题通过 data-room 挂在外层容器上，保证两个房间各有配色。
 */
export default function AppShell({
  room,
  title,
  emoji,
  tabs,
  active,
  onChange,
  rightSlot,
  onBack,
  hideBack = false,
  maxWidth = 'var(--content-max)',
  children,
}) {
  const isDesktop = useIsDesktop();
  const location = useLocation();
  const [backupOpen, setBackupOpen] = useState(false);

  // 路由变化时回到内容顶部，避免桌面端长页面滚动位置残留
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [location.pathname]);

  return (
    <div
      data-room={room}
      className="min-h-screen paper-texture"
      style={{ background: 'var(--bg)', color: 'var(--ink)', fontFamily: 'var(--font-body)' }}
    >
      {isDesktop && <SideNav active={room} onBackup={() => setBackupOpen(true)} />}

      <div
        style={{
          marginLeft: isDesktop ? 'var(--sidebar-w)' : 0,
          minHeight: '100vh',
        }}
      >
        {/* 移动端顶部栏 */}
        {!isDesktop && (
          <TopBar
            title={title}
            emoji={emoji}
            onBack={onBack}
            showBack={!hideBack}
            onBackup={() => setBackupOpen(true)}
            rightSlot={rightSlot}
          />
        )}

        <div
          style={{
            // 再宽的内容区都会失去阅读节奏，用两档上限收住
            maxWidth: maxWidth,
            margin: '0 auto',
            padding: isDesktop ? '30px 32px 56px' : '16px 16px',
            paddingBottom: !isDesktop && tabs?.length ? 'calc(6rem + env(safe-area-inset-bottom, 0px))' : undefined,
          }}
        >
          {/* 桌面端页头 + 页内分段导航 */}
          {isDesktop && (
            <header style={{ marginBottom: 22 }}>
              <div className="flex items-end justify-between gap-4 mb-4">
                <div className="flex items-center gap-2.5">
                  {emoji && <span style={{ fontSize: 'var(--fs-emoji-lg)', lineHeight: 1 }}>{emoji}</span>}
                  <h1 className="display font-extrabold" style={{ fontSize: 'var(--fs-2xl)', lineHeight: 1.2, margin: 0 }}>
                    {title}
                  </h1>
                </div>
                {rightSlot}
              </div>
              {tabs?.length > 1 && (
                <nav
                  className="flex gap-1"
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--line)',
                    borderRadius: 14,
                    padding: 4,
                    width: 'fit-content',
                  }}
                >
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onChange(tab.id)}
                      className="flex items-center gap-1.5"
                      style={{
                        padding: '8px 16px',
                        borderRadius: 10,
                        border: 'none',
                        background: active === tab.id ? 'var(--accent-soft)' : 'transparent',
                        color: active === tab.id ? 'var(--accent)' : 'var(--ink-faint)',
                        fontSize: 'var(--fs-sm)',
                        fontWeight: active === tab.id ? 700 : 500,
                        minHeight: 38,
                      }}
                    >
                      <tab.Icon size={15} />
                      {tab.label}
                    </button>
                  ))}
                </nav>
              )}
            </header>
          )}

          {children}
        </div>
      </div>

      {/* 移动端底部页内导航 */}
      {!isDesktop && tabs?.length > 1 && (
        <BottomTabBar tabs={tabs} active={active} onChange={onChange} />
      )}

      {backupOpen && (
        <LazyBackupSheet onClose={() => setBackupOpen(false)} />
      )}
    </div>
  );
}

// 延迟加载备份抽屉，不进首屏包体
function LazyBackupSheet(props) {
  const [Mod, setMod] = useState(null);
  useEffect(() => {
    import('./BackupSheet').then((m) => setMod(() => m.default));
  }, []);
  if (!Mod) return null;
  return <Mod {...props} />;
}
