import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AuthGuard from './components/AuthGuard';
import ToastContainer from './components/ToastContainer';
import { ConfirmProvider } from './components/ConfirmDialog';
import { AuthProvider } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
// 首屏必需，直接打包进主包
import HallPage from './pages/HallPage';
import LoginPage from './pages/LoginPage';

// 房间页按需加载：首屏只下载「登录 + 大厅」，进哪个房间再拉哪份代码，
// 首包体积因此明显变小，弱网下打开更快。
const GymPage = lazy(() => import('./pages/gym/GymPage'));
const FoyerPage = lazy(() => import('./pages/foyer/FoyerPage'));
const DiaryPage = lazy(() => import('./pages/diary/DiaryPage'));

function RouteFallback() {
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '60vh', color: 'var(--ink-faint)', fontSize: 'var(--fs-base)',
      }}
    >
      加载中…
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<LoginPage />} />
                <Route path="/hall" element={<AuthGuard><HallPage /></AuthGuard>} />
                <Route path="/gym/*" element={<AuthGuard><GymPage /></AuthGuard>} />
                <Route path="/foyer/*" element={<AuthGuard><FoyerPage /></AuthGuard>} />
                <Route path="/diary" element={<AuthGuard><DiaryPage /></AuthGuard>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <ToastContainer />
          </BrowserRouter>
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
