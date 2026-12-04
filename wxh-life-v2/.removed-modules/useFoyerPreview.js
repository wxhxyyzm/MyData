import { useEffect, useState } from 'react';
import { fetchOverview } from '../lib/overview';

/**
 * 房间卡片摘要文案。
 *
 * 数据来自 fetchOverview 的统一缓存 —— 大厅本身也要用这份总览，
 * 因此这里不再单独发请求（之前 foyer_notes 被查了 3 次）。
 */
export function useFoyerPreview() {
  const [preview, setPreview] = useState(undefined);

  useEffect(() => {
    let alive = true;
    fetchOverview()
      .then((overview) => { if (alive) setPreview(overview.previews?.foyer ?? null); })
      .catch(() => { if (alive) setPreview(null); });
    return () => { alive = false; };
  }, []);

  return preview;
}
