import { useEffect, useState } from 'react';

/**
 * 响应式断点检测。
 *
 * 之所以手写而不用 CSS 媒体变量：部分布局（侧边栏 vs 底部栏）需要
 * 在 JS 层切换不同组件树，纯 CSS 无法做到。
 *
 * @param {string} query CSS 媒体查询串，如 '(min-width: 768px)'
 */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (event) => setMatches(event.matches);
    setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/** 是否为桌面视图（>= 768px） */
export function useIsDesktop() {
  return useMediaQuery('(min-width: 768px)');
}

/** 是否为宽屏视图（>= 1180px） */
export function useIsWide() {
  return useMediaQuery('(min-width: 1180px)');
}
