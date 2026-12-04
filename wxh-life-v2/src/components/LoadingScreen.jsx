// ─────────────────────────────────────────────────────────────
// 骨架屏
//
// 原来是一个居中的小转圈 + "Loading"，白屏感强、显得慢。
// 改成贴合真实版式的骨架，让等待期间用户已经能看出页面结构，
// 观感上快很多（同样的等待时间，感知差异很大）。
// ─────────────────────────────────────────────────────────────

function Bone({ w = '100%', h = 14, r = 8, style }) {
  return (
    <div
      className="skeleton"
      style={{ width: w, height: h, borderRadius: r, ...style }}
    />
  );
}

/** 卡片骨架 */
function CardBone({ lines = 2, isDesktop }) {
  return (
    <div className="card" style={{ padding: isDesktop ? 20 : 18, display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Bone w={isDesktop ? 44 : 48} h={isDesktop ? 44 : 48} r={14} />
        <div style={{ flex: 1, display: 'grid', gap: 8 }}>
          <Bone w="42%" h={14} />
          <Bone w="68%" h={11} />
        </div>
      </div>
      {Array.from({ length: lines }).map((_, index) => (
        <Bone key={index} w={index % 2 === 0 ? '88%' : '64%'} h={11} />
      ))}
    </div>
  );
}

/**
 * 全屏骨架。type 决定版式：
 * 'hall' 大厅卡片流 · 'list' 清单列表 · 'detail' 详情 · 'plain' 纯骨架
 */
export default function LoadingScreen({ type = 'plain', isDesktop = true }) {
  const pad = isDesktop ? '28px 32px' : '16px';

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)' }}>
      <div style={{ maxWidth: 'var(--content-max)', margin: '0 auto', padding: pad }}>
        {type !== 'plain' && (
          <div style={{ display: 'grid', gap: 10, marginBottom: 22 }}>
            <Bone w={isDesktop ? 200 : 150} h={isDesktop ? 28 : 24} r={10} />
            <Bone w={isDesktop ? 120 : 100} h={12} />
          </div>
        )}

        {type === 'hall' && (
          <>
            <div className="card" style={{ padding: isDesktop ? 20 : 18, marginBottom: 16 }}>
              <Bone w="30%" h={12} style={{ marginBottom: 16 }} />
              <div style={{ display: 'grid', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Bone w={40} h={40} r={12} />
                  <div style={{ flex: 1 }}><Bone w="50%" h={13} /></div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Bone w={40} h={40} r={12} />
                  <div style={{ flex: 1 }}><Bone w="42%" h={13} /></div>
                </div>
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isDesktop ? 'repeat(2, minmax(0, 1fr))' : '1fr',
                gap: isDesktop ? 16 : 14,
              }}
            >
              <CardBone isDesktop={isDesktop} />
              <CardBone isDesktop={isDesktop} />
            </div>
          </>
        )}

        {(type === 'list' || type === 'detail') && (
          <div style={{ display: 'grid', gap: 14 }}>
            {Array.from({ length: type === 'list' ? 3 : 6 }).map((_, index) => (
              <CardBone key={index} lines={type === 'list' ? 3 : 1} isDesktop={isDesktop} />
            ))}
          </div>
        )}

        {type === 'plain' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <CardBone isDesktop={isDesktop} lines={3} />
          </div>
        )}
      </div>
    </div>
  );
}
