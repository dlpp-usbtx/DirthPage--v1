/**
 * api.js — Lớp gọi REST API tới backend Python (FastAPI).
 * Tự động gắn token phiên mở quà và chuẩn hoá lỗi trả về.
 */

const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');

const TOKEN_KEY = 'birthday.token';
const USER_KEY = 'birthday.user_id';

const FIELD_LABELS = {
  full_name: 'Họ và tên',
  birth_date: 'Ngày sinh',
  province: 'Quê quán',
  university: 'Trường đại học',
  wish_content: 'Điều ước',
  secret_key: 'Mã quản trị',
};

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

function messageFromPayload(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload.message === 'string' && payload.message.trim()) return payload.message;
  if (typeof payload.detail === 'string' && payload.detail.trim()) return payload.detail;
  if (Array.isArray(payload.detail) && payload.detail.length > 0) {
    const first = payload.detail[0] || {};
    const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : '';
    const label = FIELD_LABELS[field] || '';
    if (first.msg) return label ? `${label}: ${first.msg}` : first.msg;
  }
  return fallback;
}

async function request(
  path,
  { method = 'GET', body, token, timeout = 15000, responseType = 'json' } = {},
) {
  const headers = { Accept: responseType === 'blob' ? 'image/*' : 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['X-Access-Token'] = token;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    if (error.name === 'AbortError') {
      throw new ApiError('Máy chủ phản hồi hơi lâu. Thử lại giúp mình nhé!', 0);
    }
    throw new ApiError(
      'Không kết nối được máy chủ. Kiểm tra backend đã chạy chưa nhé (thường là cổng 8000).',
      0,
    );
  }
  clearTimeout(timer);

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (responseType === 'blob' && response.ok) {
    payload = await response.blob();
  } else if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      messageFromPayload(payload, 'Có lỗi xảy ra, thử lại giúp mình nhé.'),
      response.status,
      payload,
    );
  }
  return payload;
}

/* ----------------------------- Session ----------------------------- */

export function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUserId() {
  try {
    const value = sessionStorage.getItem(USER_KEY);
    return value ? Number(value) : null;
  } catch {
    return null;
  }
}

export function saveSession(token, userId) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    if (userId) sessionStorage.setItem(USER_KEY, String(userId));
  } catch {
    /* chế độ riêng tư có thể chặn sessionStorage */
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    /* noop */
  }
}

/* ----------------------------- Endpoints ----------------------------- */

export function verifyIdentity(payload) {
  return request('/api/verify', { method: 'POST', body: payload });
}

export function getMe(token = getToken()) {
  return request('/api/me', { token });
}

export function getMePhoto(token = getToken()) {
  return request('/api/me/photo', { token, responseType: 'blob' });
}

export function sendWish(content, token = getToken()) {
  return request('/api/wishes', {
    method: 'POST',
    token,
    body: { wish_content: content },
  });
}

export function getAdminWishes(secretKey) {
  return request(`/api/admin/wishes?secret_key=${encodeURIComponent(secretKey)}`);
}

export function healthCheck() {
  return request('/api/health', { timeout: 5000 });
}

export { API_BASE };
