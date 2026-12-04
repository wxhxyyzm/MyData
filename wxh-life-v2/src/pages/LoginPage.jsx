import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadingScreen from '../components/LoadingScreen';
import { useAuth } from '../hooks/useAuth';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { Activity, BookOpen, ClipboardList, Dumbbell, KeyRound, Mail } from '../icons';

// ─────────────────────────────────────────────────────────────
// 登录页
//
// 单人自用的私人空间，不提供独立的注册页。
// 主路径是「邮箱验证码」：新邮箱验码后由云端自动建号，
// 老用户验码即登录，因此无需注册入口。
// 次路径是密码登录，给已经设过密码的账号用。
// ─────────────────────────────────────────────────────────────

const RESEND_SECONDS = 60;
// 只记邮箱，绝不记密码。存在浏览器本地，不上云、不进仓库；
// 无痕模式或禁用存储时读写失败都静默忽略，不影响登录。
const LAST_EMAIL_KEY = 'wxh-life.last-email';
const readLastEmail = () => {
  try { return localStorage.getItem(LAST_EMAIL_KEY) || ''; } catch { return ''; }
};
const rememberEmail = (value) => {
  try { localStorage.setItem(LAST_EMAIL_KEY, value); } catch { /* 忽略 */ }
};

export default function LoginPage() {
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const { isOwner, loading, login, sendOtp, verifyOtp } = useAuth();

  // 账号已建好且密码可用，默认走密码；验证码作为备用（换设备/忘记密码时）。
  const [mode, setMode] = useState('password'); // 'otp' | 'password'
  const [email, setEmail] = useState(readLastEmail);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState('idle'); // 'idle' | 'sent'
  const [challenge, setChallenge] = useState(null); // { verificationId, isExistingUser }
  const [countdown, setCountdown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    if (!loading && isOwner) navigate('/hall', { replace: true });
  }, [isOwner, loading, navigate]);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const startCountdown = () => {
    clearInterval(timerRef.current);
    setCountdown(RESEND_SECONDS);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  if (loading) return <LoadingScreen />;

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSendCode = async () => {
    if (!email.trim() || submitting || countdown > 0) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    const result = await sendOtp(email.trim());
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setChallenge(result.data);
    setStage('sent');
    setNotice(
      result.data?.isExistingUser
        ? '验证码已发送，请查收邮件。'
        : '验证码已发送。这个邮箱还没有账号，验码后会自动创建。',
    );
    startCountdown();
  };

  const handleVerify = async () => {
    if (!code.trim() || submitting || !challenge) return;
    setSubmitting(true);
    setError('');
    const result = await verifyOtp({
      verificationId: challenge.verificationId,
      token: code.trim(),
      email: email.trim(),
      password: password || undefined,
      isExistingUser: challenge.isExistingUser,
    });
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    rememberEmail(email.trim());
    navigate('/hall', { replace: true });
  };

  const handlePasswordLogin = async () => {
    if (!email.trim() || !password || submitting) return;
    setSubmitting(true);
    setError('');
    const result = await login(email.trim(), password);
    setSubmitting(false);
    if (result.error) {
      setError(`${result.error} 如果这是旧账号，请改用邮箱验证码登录。`);
      return;
    }
    rememberEmail(email.trim());
    navigate('/hall', { replace: true });
  };

  const otpCanSend = email.trim() && !submitting && countdown === 0;
  const otpCanVerify = code.trim() && !submitting && !!challenge;
  const pwdCanSubmit = email.trim() && password && !submitting;

  return (
    <main
      className="relative min-h-screen overflow-hidden"
      style={{
        background: 'linear-gradient(150deg, #f7f4ed 0%, #faf6ef 40%, #fdf7ee 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isDesktop ? 32 : 20,
      }}
    >
      {/* 背景装饰 */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          right: '-8%',
          width: 380,
          height: 380,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(180,83,9,0.07), transparent 68%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-14%',
          left: '-10%',
          width: 420,
          height: 420,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(200,85,58,0.06), transparent 68%)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: isDesktop ? 900 : 420,
          display: 'grid',
          gridTemplateColumns: isDesktop ? '1fr 400px' : '1fr',
          gap: isDesktop ? 56 : 0,
          alignItems: 'center',
        }}
      >
        {/* 桌面端左侧介绍 */}
        {isDesktop && (
          <section>
            <div className="mono" style={{ fontSize: 'var(--fs-2xs)', letterSpacing: '0.18em', color: '#9b8f7d' }}>
              EST. 2026 · WXH
            </div>
            <h1
              className="display font-extrabold"
              style={{ fontSize: 'var(--fs-3xl)', lineHeight: 1.05, marginTop: 16, color: '#1c1815' }}
            >
              电子生存
              <br />
              数据空间
            </h1>
            <p style={{ fontSize: 'var(--fs-base)', color: '#7c7166', marginTop: 18, lineHeight: 1.75, maxWidth: 380 }}>
              记录训练与日常。三个房间，一份数据，多设备随时同步。
            </p>

            <div style={{ display: 'flex', gap: 12, marginTop: 32 }}>
              {[
                { Icon: ClipboardList, label: '玄关', desc: '待办清单' },
                { Icon: Dumbbell, label: '健身房', desc: '训练记录' },
                { Icon: BookOpen, label: '书房', desc: '每日复盘' },
              ].map(({ Icon, label, desc }) => (
                <div
                  key={label}
                  style={{
                    padding: 16,
                    borderRadius: 18,
                    background: 'rgba(255,255,255,0.6)',
                    border: '1px solid rgba(232,230,224,0.9)',
                    backdropFilter: 'blur(8px)',
                    minWidth: 130,
                  }}
                >
                  <Icon size={22} style={{ color: '#1c1815' }} />
                  <div className="mono" style={{ fontSize: 'var(--fs-2xs)', marginTop: 14, letterSpacing: '0.1em', color: '#9b8f7d' }}>
                    {label}
                  </div>
                  <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 700, marginTop: 3, color: '#1c1815' }}>{desc}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 登录卡片 */}
        <section
          className="animate-in"
          style={{
            background: 'rgba(255,255,255,0.9)',
            backdropFilter: 'blur(18px)',
            border: '1px solid rgba(232,230,224,0.95)',
            borderRadius: isDesktop ? 24 : 22,
            boxShadow: '0 24px 70px rgba(28,24,21,0.09)',
            padding: isDesktop ? '34px 32px' : '26px 22px',
          }}
        >
          {/* 移动端头部 */}
          <div className={isDesktop ? '' : 'text-center'} style={{ marginBottom: isDesktop ? 22 : 20 }}>
            <div
              style={{
                width: isDesktop ? 50 : 66,
                height: isDesktop ? 50 : 66,
                borderRadius: isDesktop ? 16 : 20,
                background: 'linear-gradient(145deg, #2c2724, #1c1815)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 12px 30px rgba(28,24,21,0.25)',
                marginInline: isDesktop ? 0 : 'auto',
                marginBottom: isDesktop ? 18 : 16,
              }}
            >
              <Activity size={isDesktop ? 24 : 32} strokeWidth={2.1} />
            </div>
            <div className="display font-extrabold" style={{ fontSize: 'var(--fs-2xl)', lineHeight: 1.2, color: '#1c1815' }}>
              电子生存数据
            </div>
            <div className="mono" style={{ fontSize: 'var(--fs-2xs)', letterSpacing: '0.14em', color: '#9b8f7d', marginTop: 6 }}>
              PRIVATE ACCESS
            </div>
          </div>

          {/* 登录方式切换 */}
          <div
            className="flex gap-1"
            style={{
              background: 'rgba(0,0,0,0.04)',
              borderRadius: 12,
              padding: 4,
              marginBottom: isDesktop ? 20 : 22,
            }}
          >
            {[
              { id: 'password', label: '密码登录', Icon: KeyRound },
              { id: 'otp', label: '邮箱验证码', Icon: Mail },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => switchMode(id)}
                className="flex flex-1 items-center justify-center gap-1.5"
                style={{
                  minHeight: isDesktop ? 36 : 42,
                  border: 'none',
                  borderRadius: 9,
                  background: mode === id ? '#fff' : 'transparent',
                  color: mode === id ? '#1c1815' : '#9b8f7d',
                  fontSize: 'var(--fs-sm)',
                  fontWeight: mode === id ? 700 : 500,
                  boxShadow: mode === id ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <Icon size={isDesktop ? 14 : 16} />
                {label}
              </button>
            ))}
          </div>

          {/* 邮箱 */}
          <label className="block">
            <span
              className="label"
              style={{ letterSpacing: '0.1em', color: '#9b8f7d', display: 'block', marginBottom: 7 }}
            >
              邮箱
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              style={inputStyle}
            />
          </label>

          {/* 验证码模式 */}
          {mode === 'otp' && (
            <>
              <label className="block" style={{ marginTop: isDesktop ? 18 : 20 }}>
                <span
                  className="label"
                  style={{ letterSpacing: '0.1em', color: '#9b8f7d', display: 'block', marginBottom: 7 }}
                >
                  验证码
                </span>
                <div className="flex" style={{ gap: 10 }}>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    onKeyDown={(e) => e.key === 'Enter' && otpCanVerify && handleVerify()}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="邮件里的 6 位数字"
                    disabled={stage !== 'sent'}
                    style={{ ...inputStyle, flex: 1, opacity: stage === 'sent' ? 1 : 0.55 }}
                  />
                  <button
                    type="button"
                    onClick={handleSendCode}
                    disabled={!otpCanSend}
                    style={{
                      flexShrink: 0,
                      minWidth: isDesktop ? 96 : 104,
                      minHeight: isDesktop ? 47 : 51,
                      borderRadius: 12,
                      border: '1.5px solid #1c1815',
                      background: otpCanSend ? 'transparent' : '#f1eee8',
                      color: otpCanSend ? '#1c1815' : '#a89d8d',
                      fontSize: 'var(--fs-sm)',
                      fontWeight: 700,
                      cursor: otpCanSend ? 'pointer' : 'not-allowed',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {countdown > 0 ? `${countdown}s` : stage === 'sent' ? '重发' : '获取验证码'}
                  </button>
                </div>
              </label>

              <label className="block" style={{ marginTop: isDesktop ? 18 : 20 }}>
                <span
                  className="label"
                  style={{ letterSpacing: '0.1em', color: '#9b8f7d', display: 'block', marginBottom: 7 }}
                >
                  设置密码 · 可选
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="新用户可顺便设密码，之后能用密码登录"
                  style={inputStyle}
                />
              </label>
            </>
          )}

          {/* 密码模式 */}
          {mode === 'password' && (
            <label className="block" style={{ marginTop: isDesktop ? 18 : 20 }}>
              <span
                className="label"
                style={{ letterSpacing: '0.1em', color: '#9b8f7d', display: 'block', marginBottom: 7 }}
              >
                密码
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && pwdCanSubmit && handlePasswordLogin()}
                autoComplete="current-password"
                placeholder="••••••••"
                style={inputStyle}
              />
            </label>
          )}

          {notice && (
            <div
              style={{
                marginTop: 14,
                padding: '11px 14px',
                borderRadius: 12,
                background: '#f0f7ee',
                color: '#4d7c3f',
                fontSize: 'var(--fs-sm)',
                lineHeight: 1.55,
              }}
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              style={{
                marginTop: 14,
                padding: '11px 14px',
                borderRadius: 12,
                background: '#fef2f2',
                color: '#b91c1c',
                fontSize: 'var(--fs-sm)',
                lineHeight: 1.55,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={mode === 'otp' ? handleVerify : handlePasswordLogin}
            disabled={mode === 'otp' ? !otpCanVerify : !pwdCanSubmit}
            style={{
              marginTop: isDesktop ? 22 : 24,
              width: '100%',
              minHeight: isDesktop ? 50 : 54,
              borderRadius: 14,
              border: 'none',
              background: 'linear-gradient(135deg, #2c2724, #1c1815)',
              color: '#fff',
              fontSize: 'var(--fs-md)',
              fontWeight: 700,
              cursor: (mode === 'otp' ? otpCanVerify : pwdCanSubmit) ? 'pointer' : 'not-allowed',
              opacity: (mode === 'otp' ? otpCanVerify : pwdCanSubmit) ? 1 : 0.5,
              transition: 'transform 0.15s ease, opacity 0.15s ease',
            }}
          >
            {submitting ? '进入中…' : mode === 'otp' ? '验证并进入' : '进入'}
          </button>

          <div
            className="mono"
            style={{
              marginTop: isDesktop ? 20 : 22,
              textAlign: 'center',
              fontSize: 'var(--fs-2xs)',
              color: '#a89d8d',
              lineHeight: 1.7,
            }}
          >
            wxh 的私人空间 · 非请勿入
          </div>
        </section>
      </div>
    </main>
  );
}

const inputStyle = {
  width: '100%',
  padding: '13px 15px',
  fontSize: 'var(--fs-input)',
  fontFamily: 'var(--font-body)',
  color: '#1c1815',
  background: 'rgba(255,255,255,0.8)',
  border: '1.5px solid #e6e2da',
  borderRadius: 12,
  outline: 'none',
  transition: 'border-color 0.15s ease',
};
