// ─────────────────────────────────────────────────────────────
// 全局确认弹窗
//
// 用 ctx + hook 的方式提供一句式调用：
//   const confirm = useConfirm();
//   if (!(await confirm({ title, message }))) return;
// 比到处写两击确认或本地 state 更统一，也避免「误删无提示」。
//
// 移动端从底部滑出（抽屉），桌面端居中卡片；危险操作（删除）默认红色。
// ─────────────────────────────────────────────────────────────

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from '../icons';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { sheetScroll } from '../lib/mobile';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null); // { title, message, confirmText, cancelText, danger }
  const resolverRef = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolverRef.current = resolve;
    setState({
      title: options.title || '确认操作',
      message: options.message || '',
      confirmText: options.confirmText || '确定',
      cancelText: options.cancelText || '取消',
      danger: options.danger !== false, // 删除类默认走危险（红）样式
    });
  }), []);

  const close = useCallback((result) => {
    setState(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    if (resolve) resolve(result);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <ConfirmModal
          state={state}
          onCancel={() => close(false)}
          onConfirm={() => close(true)}
        />
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  // 即便不在 Provider 内也返回一个安全函数，避免崩溃
  return ctx || (() => Promise.resolve(false));
}

function ConfirmModal({ state, onCancel, onConfirm }) {
  const isDesktop = useIsDesktop();

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
      else if (e.key === 'Enter') onConfirm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, onConfirm]);

  const dangerColor = '#dc2626';
  const accentBtn = state.danger ? dangerColor : 'var(--accent)';
  const accentSoft = state.danger ? '#fee2e2' : 'var(--accent-soft)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        display: 'flex',
        alignItems: isDesktop ? 'center' : 'flex-end',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.34)',
        padding: isDesktop ? 20 : 0,
        animation: 'fade-in 0.16s ease',
      }}
    >
      <div
        className="card animate-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isDesktop ? 400 : '100%',
          padding: isDesktop ? 24 : 22,
          paddingBottom: isDesktop ? 24 : 'calc(22px + env(safe-area-inset-bottom, 0px))',
          borderRadius: isDesktop ? 18 : '18px 18px 0 0',
          maxHeight: '90vh',
          ...sheetScroll,
          boxShadow: '0 20px 70px rgba(0,0,0,0.2)',
        }}
      >
        <div className="flex items-start gap-3">
          {state.danger && (
            <div
              style={{
                width: isDesktop ? 38 : 42,
                height: isDesktop ? 38 : 42,
                borderRadius: 11,
                background: accentSoft,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={isDesktop ? 20 : 22} style={{ color: accentBtn }} />
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              className="display font-bold"
              style={{ fontSize: 'var(--fs-lg)', color: 'var(--ink)', marginTop: state.danger ? 4 : 0 }}
            >
              {state.title}
            </div>
            {state.message && (
              <div
                style={{
                  fontSize: 'var(--fs-sm)',
                  color: 'var(--ink-soft)',
                  marginTop: 8,
                  lineHeight: 1.65,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {state.message}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3" style={{ marginTop: isDesktop ? 22 : 20 }}>
          <button
            type="button"
            className="btn-ghost"
            style={{ flex: 1, minHeight: isDesktop ? 46 : 50, fontSize: 'var(--fs-md)' }}
            onClick={onCancel}
          >
            {state.cancelText}
          </button>
          <button
            type="button"
            style={{
              flex: 1,
              minHeight: isDesktop ? 46 : 50,
              fontSize: 'var(--fs-md)',
              fontWeight: 600,
              border: 'none',
              borderRadius: 12,
              background: accentBtn,
              color: 'white',
              cursor: 'pointer',
            }}
            onClick={onConfirm}
            autoFocus
          >
            {state.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
