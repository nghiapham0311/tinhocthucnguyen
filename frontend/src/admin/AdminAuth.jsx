import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { adminApi, setUnauthorizedHandler } from './adminApi.js';
import { Spinner } from './ui.jsx';

// status: 'loading' | 'in' | 'out'. expired = vừa bị máy chủ trả 401 giữa chừng.
const AdminAuthContext = createContext(null);

export const LOGIN_PATH = '/quan-tri/dang-nhap';

export function AdminAuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', me: null, expired: false });

  const setMe = useCallback((me) => {
    setState({ status: me ? 'in' : 'out', me: me || null, expired: false });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setState((prev) => (prev.status === 'in' ? { status: 'out', me: null, expired: true } : prev));
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    adminApi('/me')
      .then((me) => setMe(me))
      .catch(() => setMe(null));
  }, [setMe]);

  const logout = useCallback(async () => {
    try {
      await adminApi('/logout', { method: 'POST', body: {} });
    } catch (err) {
      if (err.status !== 401) throw err;
    }
    setMe(null);
  }, [setMe]);

  const value = useMemo(() => ({ ...state, setMe, logout }), [state, setMe, logout]);
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdmin() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdmin phải dùng bên trong <AdminAuthProvider>');
  return ctx;
}

export function RequireAdmin({ children }) {
  const { status } = useAdmin();
  const location = useLocation();
  if (status === 'loading') {
    return (
      <div className="adm-center">
        <Spinner label="Đang kiểm tra phiên đăng nhập…" />
      </div>
    );
  }
  if (status !== 'in') {
    const from = location.pathname + location.search;
    return <Navigate to={LOGIN_PATH} replace state={{ from }} />;
  }
  return children;
}
