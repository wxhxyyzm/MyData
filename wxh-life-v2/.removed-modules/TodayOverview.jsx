import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Loader2 } from '../icons';
import { useIsDesktop } from '../hooks/useMediaQuery';

/** 进度环：纯内联 SVG，无外部依赖 */
function ProgressRing({ done, total, color, size = 44 }) {
  const stroke = 4.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(done / total, 1) : 0;
  const offset = circumference * (1 - pct);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--line)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset 0.45s cubic-bezier(0.4, 0, 0.2, 1)' }}
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="12"
        fontWeight="700"
        fill={pct >= 1 ? color : 'var(--ink)'}
        fontFamily="var(--font-mono)"
      >
        {total > 0 ? `${done}/${total}` : '–'}
      </text>
    </svg>
  );
}

export default function TodayOverview({ data, loading, error = false, onRetry }) {
  const isDesktop = useIsDesktop();

  // 请求失败（云端瞬时错误 / 限流等）：给出明确提示与重试，绝不让它一直转
  if (error && !data) {
    return (
      <section className="card flex items-center gap-3" style={{ padding: isDesktop ? 18 : 20 }}>
        <AlertTriangle size={isDesktop ? 18 : 20} style={{ color: '#dc2626', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="font-semibold" style={{ fontSize: isDesktop ? 14 : 16, color: 'var(--ink)' }}>
            数据加载失败
          </div>
          <div style={{ fontSize: isDesktop ? 12 : 14, color: 'var(--ink-faint)', marginTop: 2 }}>
            网络或云端暂时不可用，点右边重试
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          style={{
            flexShrink: 0,
            border: 'none',
            borderRadius: 10,
            background: 'var(--accent)',
            color: 'white',
            fontWeight: 600,
            padding: isDesktop ? '9px 16px' : '11px 18px',
            fontSize: isDesktop ? 13 : 15,
            cursor: 'pointer',
            minHeight: isDesktop ? 40 : 46,
          }}
        >
          重试
        </button>
      </section>
    );
  }

  if (loading || !data) {
    return (
      <section className="card flex items-center gap-3" style={{ padding: isDesktop ? 20 : 22 }}>
        <Loader2 size={16} className="animate-spin" style={{ color: 'var(--ink-faint)' }} />
        <span className="mono" style={{ fontSize: isDesktop ? 12 : 14, color: 'var(--ink-faint)' }}>
          正在汇总今日数据…
        </span>
      </section>
    );
  }

  const { rooms, todos, headline } = data;
  const pending = headline.pendingTodos ?? 0;

  return (
    <section className="mb-6">
      {/* 标题行 */}
      <div className="flex items-end justify-between mb-3 px-1">
        <h2
          className="display font-extrabold"
          style={{ fontSize: isDesktop ? 19 : 22, color: 'var(--ink)' }}
        >
          今天要处理
        </h2>
        <div className="mono" style={{ fontSize: isDesktop ? 11 : 13, color: 'var(--ink-faint)' }}>
          {pending > 0 ? `${pending} 项待办` : '待办已清空'}
        </div>
      </div>

      {/* 房间进度 */}
      <div
        className="card overflow-hidden"
        style={{ marginBottom: todos.length > 0 ? 16 : 0 }}
      >
        {rooms.map((room, index) => (
          <Link
            key={room.id}
            to={room.path}
            className="flex items-center gap-3 active:opacity-70"
            style={{
              padding: isDesktop ? '14px 16px' : '18px 18px',
              borderTop: index === 0 ? 'none' : '1px solid var(--line)',
              textDecoration: 'none',
              minHeight: isDesktop ? 64 : 84,
            }}
          >
            <div
              style={{
                width: isDesktop ? 38 : 48,
                height: isDesktop ? 38 : 48,
                borderRadius: isDesktop ? 10 : 13,
                flexShrink: 0,
                background: room.colorSoft,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isDesktop ? 19 : 25,
              }}
            >
              {room.emoji}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="flex items-center gap-2">
                <span
                  className="font-semibold"
                  style={{ fontSize: isDesktop ? 15 : 17, color: 'var(--ink)' }}
                >
                  {room.name}
                </span>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: room.level === 'warn' ? '#ef4444' : room.color,
                    flexShrink: 0,
                  }}
                />
              </div>
              <div
                className="mt-1 truncate"
                style={{ fontSize: isDesktop ? 12 : 14, color: 'var(--ink-soft)' }}
              >
                {room.hint}
              </div>
            </div>

            {room.total !== null && (
              <ProgressRing
                done={room.done}
                total={room.total}
                color={room.color}
                size={isDesktop ? 40 : 48}
              />
            )}
          </Link>
        ))}
      </div>

      {/* 待办速览 */}
      {todos.length > 0 && (
        <div className="card overflow-hidden">
          <div
            className="flex items-center justify-between"
            style={{ padding: isDesktop ? '12px 16px 8px' : '14px 18px 8px' }}
          >
            <span
              className="mono uppercase tracking-widest"
              style={{ fontSize: isDesktop ? 10 : 12, color: 'var(--ink-faint)' }}
            >
              待办 · {todos.length}
            </span>
            <Link
              to="/foyer"
              className="mono flex items-center gap-0.5"
              style={{ fontSize: isDesktop ? 11 : 13, color: 'var(--accent)', textDecoration: 'none' }}
            >
              全部 <ChevronRight size={13} />
            </Link>
          </div>
          {todos.slice(0, 3).map((todo) => (
            <Link
              key={todo.id}
              to={todo.path}
              className="flex items-center gap-3 active:opacity-70"
              style={{
                padding: isDesktop ? '10px 16px' : '14px 18px',
                borderTop: '1px solid var(--line)',
                textDecoration: 'none',
                minHeight: isDesktop ? 44 : 54,
              }}
            >
              <span
                style={{
                  width: isDesktop ? 17 : 20,
                  height: isDesktop ? 17 : 20,
                  borderRadius: 6,
                  border: '2px solid var(--line)',
                  flexShrink: 0,
                }}
              />
              <span
                className="flex-1 truncate"
                style={{ fontSize: isDesktop ? 13 : 15, color: 'var(--ink)' }}
              >
                {todo.text}
              </span>
              <span className="mono shrink-0" style={{ fontSize: isDesktop ? 11 : 13, color: 'var(--ink-faint)' }}>
                {todo.listEmoji}
              </span>
            </Link>
          ))}
          {todos.length > 3 && (
            <div
              style={{
                padding: isDesktop ? '8px 16px' : '10px 18px',
                borderTop: '1px solid var(--line)',
                fontSize: isDesktop ? 12 : 14,
                color: 'var(--ink-faint)',
              }}
            >
              还有 {todos.length - 3} 项…
            </div>
          )}
        </div>
      )}
    </section>
  );
}
