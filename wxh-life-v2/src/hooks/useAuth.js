import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { invalidate, setScope } from '../lib/overview';

// ─────────────────────────────────────────────────────────────
// 登录态管理（云服务版）
//
// 单人自用场景：只有一个账号，因此不提供注册入口，也没有访客模式。
// 未登录时一律回落到登录页。
//
// 身份一变就必须丢掉上一个账号的数据缓存，否则会短暂「串号」。
// 详见 lib/overview.js 里 setScope 的说明。
// ─────────────────────────────────────────────────────────────

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  /**
   * 会话的统一落地点。
   *
   * **顺序不能反**：先按账号切换清缓存，再更新 session。
   * 反过来的话，子页面会在缓存被清掉之前就拿着旧缓存渲染一次，
   * 于是「换了账号还是看见上一个人的数据」会闪一下。
   */
  const applySession = useCallback((next) => {
    setScope(next?.user?.id ?? null);
    setSession(next ?? null);
    setLoading(false);
  }, []);

  /**
   * 登录态的唯一真相源是 SDK 的 auth 事件，不是 getSession() 的返回值。
   *
   * 为什么不能用返回值：SDK 内部 `ensure()` 在续期遇到网络故障时，会**保留
   * 本地会话**、只记 60 秒冷却，但对外返回的仍然是 `data: null`。旧写法
   * `getSession().then(({ data }) => applySession(data ?? null))` 分不清
   * 「真的没会话」和「这次续期没成功」，一次握手抖动就把用户踢到登录页。
   * 隔几天没打开时本地 token 必然过期、必须走续期，所以这个场景最容易踩到。
   *
   * 事件的语义是明确的：INITIAL_SESSION 回放本地会话，TOKEN_REFRESHED 是
   * 续期成功，SIGNED_OUT 只在「凭据确实不可恢复」或主动登出时发出。
   */
  useEffect(() => {
    let mounted = true;

    // 订阅时会同步回放一次 INITIAL_SESSION，首屏不会卡在 loading。
    const unsubscribe = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      applySession(nextSession ?? null);
    });

    // getSession() 在这里只用来「触发一次续期」，返回值一概不读，
    // 续期结果由 SDK 自己通过事件广播。失败时本地会话仍在，不会误判登出。
    // 只在页面可见时触发：后台标签页不跟前台抢续期句柄（句柄轮换、旧的立即作废，
    // 两个标签页同时续期会有一个被判 invalid_grant 而把会话清掉）。
    // force=true 走 refreshSession()：SDK 续期失败后有 60 秒冷却，普通重试会被
    // 直接跳过，回到前台 / 恢复网络时需要绕过它才能真正自愈。
    const kickRefresh = (force = false) => {
      if (document.visibilityState !== 'visible') return;
      const task = force ? supabase.auth.refreshSession() : supabase.auth.getSession();
      task.catch(() => {});
    };
    kickRefresh();

    // 隔几天回来第一次续期若赶上网络抖动，切回前台 / 恢复网络时再给一次机会。
    const onVisibility = () => {
      if (document.visibilityState === 'visible') kickRefresh(true);
    };
    const onOnline = () => kickRefresh(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    // 兜底：万一 SDK 没回放事件（异常或未来升级），别让首屏永远停在加载态。
    const guard = setTimeout(() => {
      if (mounted) setLoading(false);
    }, 5000);

    return () => {
      mounted = false;
      clearTimeout(guard);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      // onAuthStateChange 可能返回取消订阅函数或 { subscription }
      if (typeof unsubscribe === 'function') unsubscribe();
      else unsubscribe?.subscription?.unsubscribe?.();
    };
  }, [applySession]);

  const login = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message || '登录失败，请检查邮箱和密码' };
    // 主动清一次：不能只依赖 setScope 的 id 比对。
    // 首次加载时 scope 还是 null、而缓存里已经装着上一个账号的数据，
    // 这时 setScope(null) 会判定「没变化」而不清 —— 宁可多清一次。
    invalidate();
    setScope(data?.session?.user?.id ?? data?.user?.id ?? null);
    return {};
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    invalidate(); // 同上：登出必须无条件清空，不能只靠 id 比对
    applySession(null);
  }, [applySession]);

  /**
   * 第一步：给邮箱发一个验证码。
   * 返回 { verificationId, isExistingUser }，isExistingUser 决定验码后是登录还是建号。
   */
  const sendOtp = useCallback(async (email) => {
    const { data, error } = await supabase.auth.sendOtp({ email });
    if (error) return { error: error.message || '验证码发送失败，请稍后再试' };
    return { data };
  }, []);

  /**
   * 第二步：用验证码换会话。新邮箱会自动创建账号，因此不需要独立的注册页。
   * password 可选，传了就顺便设上，之后可以用密码登录。
   */
  const verifyOtp = useCallback(async ({ verificationId, token, email, password, isExistingUser }) => {
    const { error } = await supabase.auth.verifyOtp({
      verificationId,
      token,
      email,
      password: password || undefined,
      isExistingUser: !!isExistingUser,
    });
    if (error) return { error: error.message || '验证码不正确或已过期' };
    invalidate(); // 可能是另一个账号，缓存不能留
    return {};
  }, []);

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    isOwner: !!session,
    loading,
    login,
    logout,
    sendOtp,
    verifyOtp,
  }), [loading, login, logout, sendOtp, verifyOtp, session]);

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
