import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk';

// ─────────────────────────────────────────────────────────────
// 云服务客户端（WorkBuddy Cloud Service）
// 通过 WorkBuddy 平台云服务提供数据库 / 登录 / 存储能力，
// 数据存储在云端，多设备登录同一账号即可互通。
// ─────────────────────────────────────────────────────────────

// ── 云服务配置 ────────────────────────────────────────────────
// 这三项由构建时从 .env 注入（VITE_ 前缀），源码与仓库里不保存任何值。
//
// 说明一句边界：它们最终会被打进前端 bundle，任何人打开线上页面都能看到，
// 所以本质上是「公开配置」而非秘密 —— 真正挡住跨账号读数据的是服务端的
// RLS（owner_id = auth.uid()）。放到 .env 是为了不让它们出现在源码和
// 仓库历史里，不构成额外的安全强度。
const endpoint = import.meta.env.VITE_CLOUD_ENDPOINT;
const oauthRelayBaseUrl = import.meta.env.VITE_CLOUD_OAUTH_RELAY;
const publishableKey = import.meta.env.VITE_CLOUD_PUBLISHABLE_KEY;

const missing = [
  ['VITE_CLOUD_ENDPOINT', endpoint],
  ['VITE_CLOUD_OAUTH_RELAY', oauthRelayBaseUrl],
  ['VITE_CLOUD_PUBLISHABLE_KEY', publishableKey],
].filter(([, value]) => !value).map(([key]) => key);

if (missing.length) {
  throw new Error(
    `缺少云服务配置：${missing.join('、')}。请参照 .env.example 在项目根目录创建 .env 后重新构建。`,
  );
}

export const cloud = createWorkBuddyCloud({
  endpoint,
  oauthRelayBaseUrl,
  publishableKey,
});

/**
 * 兼容层：云服务的数据库模块与 supabase-js 的 from()/rpc() 用法完全一致，
 * 这里以 `supabase` 之名导出，使既有 api.js 无需改动即可迁移。
 */
export const supabase = {
  from: (table) => cloud.database.from(table),
  rpc: (...args) => cloud.database.rpc(...args),
  auth: {
    getSession: () => cloud.auth.getSession(),
    refreshSession: () => cloud.auth.refreshSession(),
    onAuthStateChange: (callback) => cloud.auth.onAuthStateChange(callback),
    signInWithPassword: (credentials) => cloud.auth.signInWithPassword(credentials),
    signOut: () => cloud.auth.signOut(),
    // 邮箱验证码：新邮箱验码后自动建号，老用户直接登录（由 isExistingUser 决定）
    sendOtp: (credentials) => cloud.auth.sendOtp(credentials),
    verifyOtp: (params) => cloud.auth.verifyOtp(params),
  },
};

export const cloudServiceConfig = { endpoint, oauthRelayBaseUrl, publishableKey };
