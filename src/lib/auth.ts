export interface KickoUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  mobile?: string;
  role?: string;
  token?: string;
}

const parseJwtPayload = (token: string): Record<string, any> | null => {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
};

export const isJwtExpired = (token?: string): boolean => {
  if (!token) return true;
  const payload = parseJwtPayload(token);
  if (!payload) return true;
  if (typeof payload.exp === 'number' && Date.now() >= payload.exp * 1000) {
    return true;
  }
  return false;
};

export const clearUserAuth = (): void => {
  localStorage.removeItem('kicko_user');
  localStorage.removeItem('current-user');
  localStorage.removeItem('user-logged-in');
};

export const getValidKickoUser = (): KickoUser | null => {
  const raw = localStorage.getItem('kicko_user');
  if (!raw) return null;
  try {
    const user = JSON.parse(raw) as KickoUser;
    if (!user?.id || !user?.token || isJwtExpired(user.token)) {
      clearUserAuth();
      return null;
    }
    const payload = parseJwtPayload(user.token);
    const role = String(user.role || payload?.role || 'customer').toLowerCase();
    if (role !== 'customer') {
      clearUserAuth();
      return null;
    }
    return user;
  } catch {
    clearUserAuth();
    return null;
  }
};
