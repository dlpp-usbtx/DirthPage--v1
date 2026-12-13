/**
 * auth.js — Kiểm tra form xác thực, hiển thị lỗi từng trường
 * và chuyển hướng sang trang chúc mừng khi mở quà thành công.
 */

import { verifyIdentity, saveSession, ApiError } from './api.js';
import { HCMC_UNIVERSITIES, populateSelect, VIETNAM_PROVINCES } from './form-options.js';

const FORM_FIELDS = ['full_name', 'birth_date', 'province', 'university'];

const form = document.getElementById('verify-form');
const submitBtn = document.getElementById('verify-submit');
const alertBox = document.getElementById('form-alert');
const note = document.getElementById('form-note');
populateSelect(document.getElementById('province'), VIETNAM_PROVINCES);
populateSelect(document.getElementById('university'), HCMC_UNIVERSITIES);
const fields = FORM_FIELDS.map((name) => ({
  name,
  input: document.getElementById(name),
  error: document.getElementById(`err-${name}`),
  wrapper: document.querySelector(`.field[data-field="${name}"]`),
})).filter((field) => field.input);

/* ------------------------------ Tiện ích ------------------------------ */

function setAlert(message, tone = 'info') {
  alertBox.textContent = message || '';
  alertBox.dataset.tone = tone;
  alertBox.hidden = !message;
}

function clearFieldError(field) {
  field.error.textContent = '';
  field.input.classList.remove('input-error');
  field.input.removeAttribute('aria-invalid');
}

function setFieldError(field, message, { shake = true } = {}) {
  field.error.textContent = message;
  field.input.classList.add('input-error');
  field.input.setAttribute('aria-invalid', 'true');
  if (shake) {
    field.wrapper.classList.remove('shake');
    // Buộc trình duyệt tính lại style để animation chạy lại
    void field.wrapper.offsetWidth;
    field.wrapper.classList.add('shake');
  }
}

function clearAllErrors() {
  fields.forEach(clearFieldError);
}

function setLoading(isLoading) {
  submitBtn.classList.toggle('is-loading', isLoading);
  submitBtn.disabled = isLoading;
  if (isLoading) submitBtn.setAttribute('aria-busy', 'true');
  else submitBtn.removeAttribute('aria-busy');
}

function parseDate(value) {
  const raw = String(value || '').trim();
  const patterns = [
    /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/,
    /^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match) {
      const [, first, second, third] = match;
      const year = first.length === 4 ? Number(first) : Number(third);
      const day = first.length === 4 ? Number(third) : Number(first);
      const month = Number(second);
      const date = new Date(year, month - 1, day);
      if (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
      ) {
        return date;
      }
      return null;
    }
  }
  return null;
}

function validateField(field) {
  const value = field.input.value.trim();
  const currentYear = new Date().getFullYear();

  if (!value) {
    return 'Ô này không được để trống nhé.';
  }

  if (field.name === 'full_name' && value.length < 2) {
    return 'Họ tên cần ít nhất 2 ký tự.';
  }

  if (field.name === 'birth_date') {
    if (!/^[\d\s/.-]+$/.test(value)) {
      return 'Ngày sinh chỉ gồm số và dấu /, ví dụ 20/10/2000.';
    }
    const date = parseDate(value);
    if (!date) {
      return 'Ngày sinh chưa hợp lệ. Định dạng đúng: DD/MM/YYYY.';
    }
    if (date.getFullYear() < 1900 || date.getFullYear() > currentYear) {
      return 'Năm sinh trông chưa hợp lý, kiểm tra lại nhé.';
    }
  }

  return '';
}

function validateForm() {
  let firstInvalid = null;
  fields.forEach((field) => {
    const message = validateField(field);
    if (message) {
      setFieldError(field, message, { shake: false });
      if (!firstInvalid) firstInvalid = field;
    } else {
      clearFieldError(field);
    }
  });
  return firstInvalid;
}

/* --------------------------- Tương tác form --------------------------- */

fields.forEach((field) => {
  const clearErrorOnEdit = () => {
    if (field.input.classList.contains('input-error')) clearFieldError(field);
    if (!alertBox.hidden) alertBox.hidden = true;
  };
  field.input.addEventListener('input', clearErrorOnEdit);
  field.input.addEventListener('change', clearErrorOnEdit);

  field.input.addEventListener('blur', () => {
    if (!field.input.value.trim()) return;
    const message = validateField(field);
    if (message) setFieldError(field, message, { shake: false });
    else clearFieldError(field);
  });
});

function focusField(name) {
  const field = fields.find((item) => item.name === name);
  if (!field) return;
  field.input.focus();
  field.input.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function applyServerErrors(errors = {}) {
  let first = null;
  Object.entries(errors).forEach(([name, message]) => {
    const field = fields.find((item) => item.name === name);
    if (!field) return;
    setFieldError(field, message);
    if (!first) first = name;
  });
  if (first) focusField(first);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitBtn.disabled) return;

  setAlert('');
  const firstInvalid = validateForm();
  if (firstInvalid) {
    setAlert('Còn vài ô chưa đúng, mình đánh dấu giúp bạn rồi đó.', 'warn');
    firstInvalid.input.focus();
    return;
  }

  const payload = {
    full_name: document.getElementById('full_name').value.trim(),
    birth_date: document.getElementById('birth_date').value.trim(),
    province: document.getElementById('province').value.trim(),
    university: document.getElementById('university').value.trim(),
  };

  setLoading(true);
  note.textContent = 'Đang kiểm tra thông tin…';

  try {
    const result = await verifyIdentity(payload);

    if (result.status === 'success') {
      clearAllErrors();
      saveSession(result.token, result.user_id);
      setAlert(result.message || 'Chính xác! Đang mở món quà cho bạn…', 'success');
      setLoading(false);
      submitBtn.disabled = true;
      setTimeout(() => {
        window.location.assign(result.redirect_url || '/celebration.html');
      }, 650);
      return;
    }

    if (result.status === 'partial_match') {
      applyServerErrors(result.errors || {});
      setAlert(
        result.message || 'Gần đúng rồi! Hãy kiểm tra lại các trường được đánh dấu nhé.',
        'warn',
      );
      return;
    }

    applyServerErrors(result.errors || {});
    setAlert(result.message || 'Thông tin chưa khớp. Thử lại giúp mình nhé.', 'error');
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      setAlert(error.message, 'warn');
    } else {
      setAlert(error.message || 'Không gửi được thông tin. Thử lại giúp mình nhé.', 'error');
    }
  } finally {
    setLoading(false);
    note.textContent = 'Sai 1–2 thông tin vẫn được, mình sẽ nhắc nhẹ thôi.';
  }
});

/* ----------------------- Trang trí bầu trời ----------------------- */

function createStarField(container, count) {
  if (!container) return;
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const star = document.createElement('span');
    star.className = 'star';
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 100}%`;
    star.style.setProperty('--size', `${1 + Math.random() * 2.2}px`);
    star.style.setProperty('--delay', `${Math.random() * 7}s`);
    star.style.setProperty('--duration', `${3 + Math.random() * 4.5}s`);
    fragment.append(star);
  }
  container.append(fragment);
}

createStarField(document.getElementById('star-field'), 90);
