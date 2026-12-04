import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Database, LogOut } from '../icons';
import { useAuth } from '../hooks/useAuth';

/**
 * 移动端顶部栏。
 * 固定提供「数据备份」与「登出」两个入口——桌面端这两个操作在 SideNav，
 * 移动端没有侧边栏，所以必须在这里兜底，否则备份功能在手机上不可达。
 * rightSlot 用于页面级的额外操作（如健身房「今天」的日期）。
 */
export default function TopBar({ title, emoji, onBack, onBackup, rightSlot, showBack = true }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const handleBack = onBack ?? (() => navigate(-1));

  const iconBtn = {
    width: 40,
    height: 40,
    minHeight: 0,
    padding: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  };

  return (
    <div className="sticky top-0 z-10" style={{ background: 'var(--bg)', borderBottom: '1px solid var(--line)' }}>
      <div
        className="mx-auto flex items-center gap-2"
        style={{ maxWidth: 520, padding: '10px 14px' }}
      >
        {showBack ? (
          <button
            type="button"
            className="btn-ghost"
            style={{ ...iconBtn, width: 'auto', padding: '0 12px', fontSize: 'var(--fs-xs)' }}
            onClick={handleBack}
          >
            <ChevronLeft size={17} />
            返回
          </button>
        ) : (
          // 大厅这类根页面没有「上一级」，去掉返回键后用等宽占位顶住，
          // 否则标题会被右边两个图标挤得偏左
          <div aria-hidden style={{ width: 74, flexShrink: 0 }} />
        )}

        <div
          className="display flex min-w-0 flex-1 items-center justify-center gap-1.5"
          style={{ fontSize: 'var(--fs-lg)', fontWeight: 700 }}
        >
          <span>{emoji}</span>
          <span className="truncate">{title}</span>
        </div>

        <div className="flex items-center justify-end gap-1" style={{ flexShrink: 0 }}>
          {rightSlot}
          {onBackup && (
            <button
              type="button"
              className="btn-ghost"
              style={iconBtn}
              onClick={onBackup}
              aria-label="数据备份"
              title="数据备份"
            >
              <Database size={17} />
            </button>
          )}
          <button
            type="button"
            className="btn-ghost"
            style={iconBtn}
            onClick={logout}
            aria-label="登出"
            title="登出"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
