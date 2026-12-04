import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import RoomCard from '../components/RoomCard';
import TodoSection from '../components/TodoSection';
import LoadingScreen from '../components/LoadingScreen';
import { fetchOverview, prefetchAll } from '../lib/overview';
import { ROOMS } from '../lib/rooms';
import { getWeekday, todayStr } from '../lib/utils';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { AlertTriangle } from '../icons';

function getGreeting(hour) {
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  if (hour < 23) return '晚上好';
  return '夜深了';
}

export default function HallPage() {
  const isDesktop = useIsDesktop();
  const today = todayStr();

  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  // 存具体错误信息，而不是一个布尔值 —— 出错时要把它显示出来，
  // 否则用户只看到房间卡片空着，完全不知道是网络还是权限问题
  const [overviewError, setOverviewError] = useState(null);

  useEffect(() => {
    let mounted = true;
    setOverviewLoading(true);
    setOverviewError(null);
    fetchOverview()
      .then((result) => {
        if (!mounted) return;
        setOverview(result);
        // 大厅渲染完、浏览器空闲时，把三个房间的数据提前拉进缓存。
        // 这样点进房间基本是瞬时打开，不用再等一次云端往返。
        prefetchAll();
      })
      .catch((err) => {
        console.error('[overview] 加载失败:', err);
        if (mounted) {
          setOverview(null);
          setOverviewError(err?.message || String(err) || '未知错误');
        }
      })
      .finally(() => { if (mounted) setOverviewLoading(false); });
    return () => { mounted = false; };
  }, []);

  const handleRetry = () => {
    setOverviewLoading(true);
    setOverviewError(null);
    fetchOverview({ force: true })
      .then((result) => setOverview(result))
      .catch((err) => {
        setOverview(null);
        setOverviewError(err?.message || String(err) || '未知错误');
      })
      .finally(() => setOverviewLoading(false));
  };

  if (overviewLoading) return <LoadingScreen type="hall" isDesktop={isDesktop} />;

  // 加载失败必须让用户看见：之前这里没渲染任何东西，overview 为 null 时
  // RoomCard 会拿到 undefined 的 preview，于是一直显示灰色骨架条，
  // 看起来就像「玄关卡片下面的文字没了」，而且无从判断原因。
  if (overviewError) {
    return (
      <AppShell
        room="hall"
        title="WXH 的数据空间"
        emoji="🏠"
        maxWidth={isDesktop ? 'var(--content-max)' : 520}
        hideBack
      >
        <div
          className="card animate-in"
          style={{ padding: isDesktop ? 34 : 28, textAlign: 'center' }}
        >
          <div
            style={{
              width: 56, height: 56, borderRadius: 16, background: 'var(--accent-soft)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
            }}
          >
            <AlertTriangle size={26} style={{ color: 'var(--accent)' }} />
          </div>
          <div className="display font-bold" style={{ fontSize: 'var(--fs-xl)', marginBottom: 8 }}>
            大厅数据没加载出来
          </div>
          <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)', lineHeight: 1.7, marginBottom: 12 }}>
            房间卡片暂时显示不了统计。下面是原始错误信息，发给我就能定位：
          </div>
          <div
            className="mono"
            style={{
              fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', background: 'var(--bg)',
              border: '1px solid var(--line)', borderRadius: 10, padding: '10px 12px',
              marginBottom: 18, textAlign: 'left', wordBreak: 'break-all',
            }}
          >
            {overviewError}
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={handleRetry}
            style={{ padding: isDesktop ? '11px 22px' : '12px 24px', fontSize: 'var(--fs-base)', minHeight: 0 }}
          >
            重新加载
          </button>
        </div>
      </AppShell>
    );
  }

  const pending = overview?.headline?.pendingTodos ?? 0;
  const previews = overview?.previews ?? {};
  const greeting = getGreeting(new Date().getHours());

  // rooms 是 overview 里带 hint 的房间对象。万一以后加了房间却忘了同步 overview.js，
  // 这里用 hint 兜底，卡片不会退化成一条永远填不满的灰色骨架条。
  const previewFallback = (roomId) => overview?.rooms?.find((r) => r.id === roomId)?.hint;
  const roomCards = ROOMS.map((room) => ({
    ...room,
    preview: previews[room.id] ?? previewFallback(room.id),
  }));

  return (
    <AppShell
      room="hall"
      title="WXH 的数据空间"
      emoji="🏠"
      maxWidth={isDesktop ? 'var(--content-max)' : 520}
      hideBack
    >
      {/* 问候 hero */}
      <section
        className="card animate-in"
        style={{
          padding: isDesktop ? '26px 28px' : '24px 22px',
          marginBottom: isDesktop ? 24 : 20,
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--accent-soft), white 55%), var(--bg-card))',
          borderColor: 'transparent',
        }}
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="display font-extrabold" style={{ fontSize: 'var(--fs-2xl)', color: 'var(--ink)', lineHeight: 1.2 }}>
              {greeting}
            </div>
            <div className="mono mt-1.5" style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-soft)' }}>
              {getWeekday(today)} · {today}
            </div>
          </div>
          <div
            style={{
              flexShrink: 0,
              width: isDesktop ? 46 : 52,
              height: isDesktop ? 46 : 52,
              borderRadius: 14,
              background: 'var(--bg-card)',
              boxShadow: '0 4px 14px rgba(0,0,0,0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 'var(--fs-emoji-md)',
            }}
          >
            🏠
          </div>
        </div>
        {pending > 0 && (
          <div
            className="mt-4"
            style={{
              fontSize: 'var(--fs-sm)',
              color: 'var(--ink-soft)',
              background: 'var(--bg-card)',
              borderRadius: 12,
              padding: isDesktop ? '10px 14px' : '12px 14px',
              border: '1px solid var(--line)',
            }}
          >
            今天还有 <strong style={{ color: 'var(--ink)' }}>{pending}</strong> 项待办等着你，滑下去处理一下吧
          </div>
        )}
      </section>

      {/* 常驻待办 */}
      <div className="flex items-end justify-between mb-3 px-1">
        <h2 className="display font-extrabold" style={{ fontSize: 'var(--fs-xl)', color: 'var(--ink)' }}>
          常驻待办
        </h2>
        <Link
          to="/foyer"
          className="mono flex items-center gap-0.5"
          style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', textDecoration: 'none' }}
        >
          玄关管理 <ChevronRightMini />
        </Link>
      </div>
      <div style={{ marginBottom: isDesktop ? 28 : 24 }}>
        <TodoSection />
      </div>

      {/* 房间总览 */}
      <div className="flex items-end justify-between mb-3 px-1">
        <h2 className="display font-extrabold" style={{ fontSize: 'var(--fs-xl)', color: 'var(--ink)' }}>
          房间总览
        </h2>
        <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)' }}>
          {ROOMS.length} 个房间
        </span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isDesktop ? 'repeat(2, minmax(0, 1fr))' : '1fr',
          gap: isDesktop ? 16 : 14,
        }}
      >
        {roomCards.map((room) => (
          <RoomCard key={room.id} {...room} />
        ))}
      </div>
    </AppShell>
  );
}

function ChevronRightMini() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}
