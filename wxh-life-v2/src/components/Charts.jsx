import { useEffect, useRef, useState } from 'react';
import { useIsDesktop } from '../hooks/useMediaQuery';

// ─────────────────────────────────────────────────────────────
// 图表组件（纯 SVG 手绘，零外部依赖）
// 保持轻量，避免为一个个人项目引入 ECharts / Recharts。
// ─────────────────────────────────────────────────────────────

/** 生成平滑路径（Catmull-Rom 转贝塞尔） */
function smoothPath(points) {
  if (points.length < 2) return '';
  if (points.length === 2) return `M ${points[0].x},${points[0].y} L ${points[1].x},${points[1].y}`;

  let d = `M ${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
  }
  return d;
}

/**
 * 趋势面积图。
 * 用真实像素坐标系（ResizeObserver 测宽），避免 preserveAspectRatio="none"
 * 把圆点拉成椭圆——之前 viewBox 0 0 100 100 在宽容器里 x 方向被拉伸近 10 倍。
 * @param {{label: string, value: number}[]} data
 */
export function TrendChart({ data, color = 'var(--accent)', unit = '', height = 160 }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const wrapRef = useRef(null);
  const [vw, setVw] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w) setVw(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maxValue = Math.max(...data.map((d) => d.value), 1);
  const niceMax = Math.ceil(maxValue / 10) * 10 || 10;

  const points = data.map((d, i) => ({
    x: data.length === 1 ? vw / 2 : (i / (data.length - 1)) * vw,
    y: height - (d.value / niceMax) * (height - 12) - 6,
    ...d,
  }));

  const linePath = smoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1]?.x ?? vw},${height} L ${points[0]?.x ?? 0},${height} Z`;
  const gradientId = `grad-${color.replace(/[^a-zA-Z0-9]/g, '')}`;

  // 全部为 0 时画一条平线毫无信息量，明确告诉用户"这段时间没有数据"
  const isEmpty = data.every((d) => !d.value);

  // 悬浮读数默认以数据点为中轴，但首尾两点会把气泡顶出卡片（手机上尤其明显，
  // 因为同一屏里点数少、边距窄）。靠近边缘时改成左/右对齐，保证始终在图内。
  const activeX = activeIndex !== null ? points[activeIndex]?.x ?? 0 : 0;
  const activeRatio = vw > 0 ? activeX / vw : 0.5;
  const tipShift = activeRatio < 0.15
    ? 'translateX(0)'
    : activeRatio > 0.85
      ? 'translateX(-100%)'
      : 'translateX(-50%)';

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      {vw > 0 && (
        <svg
          viewBox={`0 0 ${vw} ${height}`}
          style={{ width: '100%', height, display: 'block', overflow: 'visible' }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* 网格线 */}
          {[0, 0.25, 0.5, 0.75, 1].map((r) => (
            <line
              key={r}
              x1="0"
              y1={r * (height - 12) + 6}
              x2={vw}
              y2={r * (height - 12) + 6}
              stroke="var(--line)"
              strokeWidth="1"
            />
          ))}

          {!isEmpty && <path d={areaPath} fill={`url(#${gradientId})`} />}
          {!isEmpty && (
            <path
              d={linePath}
              fill="none"
              stroke={color}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* 数据点 + 命中区：0 值的日子不画点，否则 90 天窗口里没训练的日子在底部挤成一串 */}
          {points.map((p, i) => (
            <g key={i}>
              {p.value > 0 && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={activeIndex === i ? 5 : 3.5}
                  fill="var(--bg-card)"
                  stroke={color}
                  strokeWidth="2"
                />
              )}
              <rect
                x={p.x - vw / data.length / 2}
                y="0"
                width={vw / data.length}
                height={height}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onPointerEnter={() => setActiveIndex(i)}
                onPointerLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(i)}
              />
            </g>
          ))}
        </svg>
      )}

      {/* 空数据兜底：避免一条贴在底部的平线让人误以为图表坏了 */}
      {isEmpty && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 'var(--fs-sm)',
            color: 'var(--ink-faint)',
          }}
        >
          这段时间还没有记录
        </div>
      )}

      {/* X 轴标签 */}
      <div
        className="flex justify-between mt-1.5"
        style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)' }}
      >
        {data.length > 0 && (
          <>
            <span className="mono">{data[0].label}</span>
            {data.length > 2 && <span className="mono">{data[Math.floor(data.length / 2)].label}</span>}
            <span className="mono">{data[data.length - 1].label}</span>
          </>
        )}
      </div>

      {/* 悬浮读数 */}
      {activeIndex !== null && data[activeIndex] && (
        <div
          className="mono"
          style={{
            position: 'absolute',
            top: -6,
            left: activeX,
            transform: tipShift,
            background: 'var(--ink)',
            color: 'var(--bg)',
            padding: '4px 10px',
            borderRadius: 8,
            fontSize: 'var(--fs-xs)',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            maxWidth: '100%',
            pointerEvents: 'none',
          }}
        >
          {data[activeIndex].label} · {data[activeIndex].value}
          {unit}
        </div>
      )}
    </div>
  );
}

/**
 * 柱状图（按星期/类别对比）。
 */
export function BarChart({ data, color = 'var(--accent)', height = 130, unit = '' }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div>
      <div className="flex items-end" style={{ gap: 6, height }}>
        {data.map((d, i) => {
          const ratio = d.value / maxValue;
          const active = activeIndex === i;
          return (
            <div
              key={i}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 }}
              onPointerEnter={() => setActiveIndex(i)}
              onPointerLeave={() => setActiveIndex(null)}
            >
              {/* 数值 */}
              {d.value > 0 && (
                <span className="mono" style={{ fontSize: 'var(--fs-2xs)', color: active ? color : 'var(--ink-faint)', fontWeight: active ? 700 : 500 }}>
                  {d.value}
                </span>
              )}
              {/* 柱体 */}
              <div
                style={{
                  width: '100%',
                  height: `${Math.max(ratio * (height - 40), d.value > 0 ? 6 : 2)}px`,
                  background: d.value > 0 ? color : 'var(--line)',
                  borderRadius: '6px 6px 3px 3px',
                  opacity: d.value > 0 ? (active ? 1 : 0.75) : 0.35,
                  transition: 'height 0.4s var(--ease), opacity 0.15s ease',
                }}
              />
              {/* 标签 */}
              <span style={{ fontSize: 'var(--fs-2xs)', color: active ? 'var(--ink)' : 'var(--ink-faint)', textAlign: 'center', lineHeight: 1.2 }}>
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 环形占比图。
 */
export function DonutChart({ segments, size = 130, centerLabel, centerValue }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        {total > 0 && segments.map((seg) => {
          const ratio = seg.value / total;
          const dash = circumference * ratio;
          const gap = circumference - dash;
          const offset = -circumference * accumulated;
          accumulated += ratio;
          return (
            <circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-dasharray 0.5s var(--ease)' }}
            />
          );
        })}
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span className="display font-extrabold" style={{ fontSize: 'var(--fs-2xl)', lineHeight: 1 }}>
          {centerValue}
        </span>
        <span style={{ fontSize: 'var(--fs-2xs)', color: 'var(--ink-faint)', marginTop: 2 }}>{centerLabel}</span>
      </div>
    </div>
  );
}

/**
 * 概览数字卡。
 */
export function StatTile({ icon: Icon, label, value, unit, color }) {
  const isDesktop = useIsDesktop();
  return (
    <div className="card" style={{ padding: isDesktop ? 16 : 18, minWidth: 0 }}>
      <div className="flex items-center gap-1.5 mb-2" style={{ minWidth: 0 }}>
        {Icon && <Icon size={isDesktop ? 14 : 16} style={{ color: color || 'var(--accent)', flexShrink: 0 }} />}
        <span className="label truncate" style={{ color: 'var(--ink-faint)' }}>
          {label}
        </span>
      </div>
      {/* flexWrap：位数很多的数字（如累计字数）在窄屏上把单位挤到下一行，
          而不是把整张卡片顶宽 —— 栅格列的 minmax(0,1fr) 只保底不通，这里再兜一层 */}
      <div className="flex items-baseline gap-1" style={{ flexWrap: 'wrap', minWidth: 0 }}>
        <span className="display font-extrabold" style={{ fontSize: 'var(--fs-2xl)', lineHeight: 1.1 }}>
          {value}
        </span>
        {unit && (
          <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-faint)', fontWeight: 500 }}>{unit}</span>
        )}
      </div>
    </div>
  );
}
