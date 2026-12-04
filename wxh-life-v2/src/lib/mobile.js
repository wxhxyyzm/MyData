import { useEffect, useState } from 'react';

/**
 * 移动端"能滑得动 + 键盘不挡输入"的两件套。
 *
 * 背景（书房编辑器踩过的坑，项目里其它弹窗同一套毛病）：
 *
 * 1) 布局陷阱：flex 子项默认是 `min-height: auto`，也就是"至少要有内容那么高"。
 *    所以 `flex: 1` + `overflow-y: auto` 看起来很合理，实际永远不会产生内部滚动条——
 *    容器被内容顶到一样高，浏览器认为没有溢出，于是手机上就"怎么划都划不动"。
 *    解法是给滚动容器本身加 `min-height: 0`（见下面的 sheetScroll）。
 *
 * 2) 软键盘遮挡：iOS Safari 弹出键盘时不会缩小 window.innerHeight，
 *    底部输入框会被键盘直接盖住。只能靠 visualViewport 拿到真实可见区域，
 *    再手动把内容顶上去（`` useKeyboardInset `` 的返回值）。
 */

/**
 * 底部抽屉 / 模态里"可滚动面板"应该带的通用样式。
 * 直接展开到 style 里即可，例如：style={{ ...sheetScroll, maxHeight: '90vh' }}
 */
export const sheetScroll = {
  overflowY: 'auto',
  minHeight: 0, // 关键：没有它，flex 子项会被内容撑开，overflow 永远不生效
  WebkitOverflowScrolling: 'touch', // iOS 惯性滚动
  overscrollBehavior: 'contain', // 滚到头时不要把背后的页面也带着滚
};

/**
 * 监听软键盘抬起的高度，单位 px。
 *
 * @param {boolean} disabled 桌面端 / 无需避让时传 true
 * @returns {number} 当前被键盘遮住的高度，键盘收起时为 0
 *
 * 用法：给最外层遮罩加 `paddingBottom: inset`（配合 align-items: flex-end 的抽屉），
 * 或给内容区加 `paddingBottom: inset`（配合整屏布局）。
 */
export function useKeyboardInset(disabled) {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (disabled || typeof window === 'undefined' || typeof window.visualViewport === 'undefined') {
      return undefined;
    }
    const vv = window.visualViewport;
    const update = () => {
      // 上限 400px：窄窗口 / 地址栏伸缩等场景下 innerHeight 与 visualViewport 的差值会
      // 异常偏大，撑出巨量底部留白，看起来像"内容不见了"
      const offset = Math.max(0, Math.min(400, window.innerHeight - (vv.height + vv.offsetTop)));
      setInset(offset);
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      setInset(0);
    };
  }, [disabled]);

  return inset;
}
