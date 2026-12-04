import { useEffect, useState } from 'react';
import { fetchOverview } from '../lib/overview';

/**
 * 房间卡片摘要文案。
 *
 * 数据来自 fetchOverview 的统一缓存 —— 大厅本身也要用这份总览，
 * 因此这里不再单独发请求（之前 workout_entries 被查了 2 次）。
 */
export function useGymPreview() {
  const [preview, setPreview] = useState(undefined);

  useEffect(() => {
    let alive = true;
    fetchOverview()
      .then((overview) => { if (alive) setPreview(overview.previews?.gym ?? null); })
      .catch(() => { if (alive) setPreview(null); });
    return () => { alive = false; };
  }, []);

  return preview;
}
