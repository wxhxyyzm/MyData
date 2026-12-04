// ─────────────────────────────────────────────────────────────
// 字体栈统一定义
//
// 之前 index.html 从未引入 Fraunces / Manrope / JetBrains Mono，
// 这三个字体名全部是空壳，浏览器一路 fallback，导致各处渲染不一致，
// 且中文完全没有定义，只能用系统默认字体。
//
// 这里改为零外部依赖的系统字体栈：
//   - 不使用 Google Fonts（国内访问慢且不稳定，会拖慢首屏）
//   - 中文优先苹方 / 思源黑体 / 微软雅黑，覆盖 macOS、iOS、Windows、Android
//   - 英文与数字使用系统 UI 字体，与各平台观感一致
//   - 等宽单独一档，用于日期、数值、标签等需要对齐的场景
// ─────────────────────────────────────────────────────────────

/** 中文优先的黑体栈（正文与 UI 的主要字体） */
const CJK_SANS = [
  '"PingFang SC"',
  '"Hiragino Sans GB"',
  '"Source Han Sans SC"',
  '"Noto Sans CJK SC"',
  '"Microsoft YaHei"',
  '"微软雅黑"',
].join(', ');

/** 系统 UI 英文字体栈 */
const UI_SANS = [
  '-apple-system',
  'BlinkMacSystemFont',
  '"Segoe UI"',
  'Roboto',
  '"Helvetica Neue"',
  'Arial',
].join(', ');

/** 中文衬线栈（用于大标题，营造质感） */
const CJK_SERIF = [
  '"Songti SC"',
  '"Source Han Serif SC"',
  '"Noto Serif CJK SC"',
  '"STSong"',
  '"SimSun"',
  'Georgia',
].join(', ');

export const FONT_TOKENS = {
  /** 标题字体：中文用宋体系列，有书卷质感 */
  display: `${CJK_SERIF}, serif`,
  /** 正文字体：中文黑体 + 系统 UI 英文 */
  body: `${CJK_SANS}, ${UI_SANS}, sans-serif`,
  /** 等宽字体：日期、数值、计数 */
  mono: [
    '"SF Mono"',
    '"JetBrains Mono"',
    '"Roboto Mono"',
    'Menlo',
    'Consolas',
    '"Liberation Mono"',
    'monospace',
  ].join(', '),
};

/** 生成可直接写入 style 的 CSS 文本 */
export function fontTokensCss() {
  return `
  --font-display: ${FONT_TOKENS.display};
  --font-body: ${FONT_TOKENS.body};
  --font-mono: ${FONT_TOKENS.mono};
`;
}
