/**
 * animation.js — Điều khiển toàn bộ trang chúc mừng:
 * mở thư bằng cử chỉ, 3 vật phẩm trồi lên, polaroid, gửi điều ước
 * và màn trình diễn cú trắng đưa thư (GSAP + Canvas Confetti).
 */

import gsap from 'gsap';
import confetti from 'canvas-confetti';
import owlUrl from '../assets/images/owl.svg?url';
import samplePhotoUrl from '../assets/images/photo-01.svg?url';

import {
  clearSession,
  getMe,
  getMePhoto,
  getToken,
  sendWish,
  ApiError,
} from './api.js';
import { startHandTracking } from './handTracking.js';

/* ------------------------------ Tham chiếu DOM ------------------------------ */
const $ = (selector) => document.querySelector(selector);

const stage = $('#stage');
const envelope = $('#envelope');
const flap = $('#env-flap');
const gesture = $('.gesture');
const gifts = $('#gifts');
const giftItems = gifts ? [...gifts.children] : [];
let expandedGift = null;
giftItems.forEach((gift) => {
  [...gift.children].forEach((child) => {
    child.inert = true;
    child.setAttribute('aria-hidden', 'true');
  });
});

const openBtn = $('#open-letter-btn');
const gestureHint = $('#gesture-hint');
const gestureBar = $('#gesture-bar');
const gestureStatus = $('#gesture-status');

const cameraPanel = $('#camera-panel');
const cameraVideo = $('#camera-video');
const cameraOverlay = $('#camera-overlay');
const cameraLabel = $('#camera-label');
const cameraOff = $('#camera-off');
const cameraCaption = $('#camera-caption');
const progressCircle = $('#progress-circle');

const nameEl = $('#celebrant-name');
const polaroidBtn = $('#polaroid-btn');
const polaroidImg = $('#polaroid-img');
const polaroidFrame = $('.polaroid__frame');
const polaroidCaption = $('#polaroid-caption');
const cardTo = $('#card-to');
const cardBody = $('#card-body');
const cardSignature = $('#card-signature');

const wishPaper = $('#wish-paper');
const wishInput = $('#wish-input');
const wishCount = $('#wish-count');
const wishSend = $('#wish-send');
const wishBadge = $('#wish-badge');
const wishStamp = $('#wish-stamp');
const wishSent = $('#wish-sent');
const wishSentTime = $('#wish-sent-time');
const wishAgain = $('#wish-again');

const modal = $('#photo-modal');
const modalImg = $('#modal-img');
const modalCaption = $('#modal-caption');
const modalClose = $('#modal-close');

const owl = $('#owl');
const flyLayer = $('#fly-layer');
const soundToggle = $('#sound-toggle');
const toastEl = $('#toast');

const RING_CIRCUMFERENCE = 2 * Math.PI * 27;
if (progressCircle) {
  progressCircle.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  progressCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PREVIEW = new URLSearchParams(window.location.search).has('preview');

const DEFAULT_CARD_MESSAGE =
  'Cảm ơn bà vì đã xuất hiện trong những năm tháng thanh xuân của tui và biến ' +
  'khoảng thời gian đại học trở nên đáng nhớ.\n\n' +
  'Chúc bà tuổi mới thật nhiều sức khoẻ, thật nhiều niềm vui, và luôn hạnh ' +
  'phúc trên quãng đường sắp tới.';

/* ------------------------------ Tiện ích ------------------------------ */

let toastTimer = 0;
function showToast(message, duration = 3400) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, duration);
}

function setCameraState(state, message) {
  if (message) {
    if (cameraLabel) cameraLabel.textContent = message;
    if (gestureStatus) gestureStatus.textContent = message;
  }
  if (!cameraPanel) return;
  cameraPanel.classList.toggle('is-live', state === 'ready' || state === 'live');
  cameraPanel.classList.toggle('is-error', state === 'no-camera' || state === 'error');
}

function setHoldProgress(value) {
  const clamped = Math.max(0, Math.min(1, value));
  if (gestureBar) gestureBar.style.width = `${clamped * 100}%`;
  if (progressCircle) {
    progressCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped));
  }
}

function resolveAsset(url) {
  if (!url) return '';
  if (url === '/src/assets/images/photo-01.svg') return samplePhotoUrl;
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('/') || url.startsWith('data:')) return url;
  return `/${url.replace(/^\.?\//, '')}`;
}

/* ------------------------------ Âm thanh ------------------------------ */

function makeAudio(path, { loop = false, volume = 0.6 } = {}) {
  const audio = new Audio(new URL(`../assets/audio/${path}`, import.meta.url).href);
  audio.preload = 'auto';
  audio.loop = loop;
  audio.volume = volume;
  return audio;
}

const sounds = {
  bgm: makeAudio('birthday.wav', { loop: true, volume: 0.3 }),
  owl: makeAudio('owl.wav', { volume: 0.55 }),
  paper: makeAudio('paper.wav', { volume: 0.5 }),
  sparkle: makeAudio('sparkle.wav', { volume: 0.4 }),
};

let musicOn = false;

function playSfx(name) {
  const source = sounds[name];
  if (!source) return;
  try {
    const clone = source.cloneNode(true);
    clone.volume = source.volume;
    clone.play().catch(() => {});
  } catch {
    /* trình duyệt có thể chặn phát âm thanh */
  }
}

async function toggleMusic(force) {
  const next = typeof force === 'boolean' ? force : !musicOn;
  if (!soundToggle) return;
  if (next) {
    try {
      await sounds.bgm.play();
      musicOn = true;
    } catch {
      musicOn = false;
      showToast('Trình duyệt chặn tự phát nhạc. Bấm thêm lần nữa nhé!');
    }
  } else {
    sounds.bgm.pause();
    musicOn = false;
  }
  soundToggle.setAttribute('aria-pressed', String(musicOn));
  soundToggle.querySelector('.sound-toggle__text').textContent = musicOn ? 'Tắt nhạc' : 'Nhạc nền';
  soundToggle.title = musicOn ? 'Tắt nhạc nền' : 'Bật nhạc nền';
}

soundToggle?.addEventListener('click', () => toggleMusic());

/* ------------------------------ Bầu trời & bóng bay ------------------------------ */

function createStars(container, count = 90) {
  if (!container) return;
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const star = document.createElement('span');
    star.className = 'star';
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 100}%`;
    star.style.setProperty('--size', `${1 + Math.random() * 2.4}px`);
    star.style.setProperty('--delay', `${Math.random() * 8}s`);
    star.style.setProperty('--duration', `${3 + Math.random() * 5}s`);
    fragment.append(star);
  }
  container.append(fragment);
}

function createBalloons(container, count = 8) {
  if (!container) return;
  const colors = ['#ff9ab8', '#f7cf7d', '#a88bff', '#8fd3c7', '#ffb27a'];
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const balloon = document.createElement('span');
    balloon.className = 'balloon';
    balloon.style.setProperty('--left', `${5 + Math.random() * 90}%`);
    balloon.style.setProperty('--w', `${34 + Math.random() * 40}px`);
    balloon.style.setProperty('--dur', `${22 + Math.random() * 16}s`);
    balloon.style.setProperty('--delay', `${-Math.random() * 26}s`);
    balloon.style.setProperty('--color', colors[index % colors.length]);
    fragment.append(balloon);
  }
  container.append(fragment);
}

/* ------------------------------ Confetti ------------------------------ */

const CONFETTI_COLORS = ['#ffd489', '#ff9ab8', '#cdbcff', '#fff3d2', '#8fd3c7', '#f7cf7d'];

function celebrateBurst(origin = { y: 0.62 }) {
  if (reduceMotion) return;
  confetti({
    particleCount: 120,
    spread: 80,
    startVelocity: 46,
    origin,
    scalar: 1.05,
    ticks: 240,
    colors: CONFETTI_COLORS,
    zIndex: 70,
    disableForReducedMotion: true,
  });
  setTimeout(() => {
    confetti({
      particleCount: 60,
      angle: 60,
      spread: 60,
      origin: { x: 0, y: 0.72 },
      colors: CONFETTI_COLORS,
      zIndex: 70,
      disableForReducedMotion: true,
    });
    confetti({
      particleCount: 60,
      angle: 120,
      spread: 60,
      origin: { x: 1, y: 0.72 },
      colors: CONFETTI_COLORS,
      zIndex: 70,
      disableForReducedMotion: true,
    });
  }, 160);
}

/* ------------------------------ Hồ sơ người nhận ------------------------------ */

let localPhotoObjectUrl = null;

function setPhotoSource(source, displayName) {
  if (polaroidImg) {
    polaroidImg.src = source;
    polaroidImg.alt = `Ảnh kỷ niệm của ${displayName}`;
    polaroidImg.hidden = false;
  }
  if (polaroidFrame) polaroidFrame.hidden = false;
  if (modalImg) modalImg.src = source;
  if (polaroidBtn) polaroidBtn.disabled = false;
}

function clearPhotoSource() {
  polaroidImg?.removeAttribute('src');
  if (polaroidImg) polaroidImg.hidden = true;
  if (polaroidFrame) polaroidFrame.hidden = true;
  modalImg?.removeAttribute('src');
  if (polaroidBtn) polaroidBtn.disabled = true;
}

async function loadLocalPhoto(displayName) {
  try {
    const blob = await getMePhoto();
    const source = URL.createObjectURL(blob);
    if (localPhotoObjectUrl) URL.revokeObjectURL(localPhotoObjectUrl);
    localPhotoObjectUrl = source;
    setPhotoSource(source, displayName);
  } catch (error) {
    clearPhotoSource();
    if (error instanceof ApiError && error.status === 401 && !PREVIEW) {
      clearSession();
      window.location.replace('/index.html');
      return;
    }
    showToast(error.message || 'Không thể tải ảnh từ đường dẫn lưu trong database.');
  }
}

function fillProfile(profile) {
  const displayName = profile.display_name || profile.full_name || 'bạn';
  if (nameEl) nameEl.textContent = displayName;
  document.title = `Happy Birthday, ${displayName}!`;

  if (cardTo) cardTo.textContent = `Gửi ${displayName},`;
  if (cardBody) cardBody.textContent = profile.card_message || DEFAULT_CARD_MESSAGE;
  if (cardSignature) {
    cardSignature.textContent = profile.card_signature || '— Người gửi món quà này';
  }

  if (profile.photo_url) {
    if (profile.photo_url === '/api/me/photo') {
      if (polaroidBtn) polaroidBtn.disabled = true;
      loadLocalPhoto(displayName);
    } else {
      setPhotoSource(resolveAsset(profile.photo_url), displayName);
    }
  } else {
    clearPhotoSource();
  }

  const caption = profile.photo_caption || '';
  if (polaroidCaption) {
    polaroidCaption.textContent = caption;
    polaroidCaption.hidden = !caption;
  }
  if (modalCaption) modalCaption.textContent = caption;
}

polaroidImg?.addEventListener('error', () => {
  if (!polaroidImg.getAttribute('src')) return;
  polaroidImg.hidden = true;
  if (polaroidFrame) polaroidFrame.hidden = true;
  if (polaroidBtn) polaroidBtn.disabled = true;
  showToast('Không tải được ảnh từ photo_url trong database. Hãy kiểm tra đường dẫn ảnh.');
});

/* ------------------------------ Mở thư ------------------------------ */

let opened = false;
let tracker = null;

function openEnvelope(reason = 'button') {
  if (opened) return;
  opened = true;

  stage?.classList.add('is-open');
  gifts?.setAttribute('aria-hidden', 'false');
  setHoldProgress(1);
  if (gestureHint) gestureHint.textContent = 'Lá thư đã mở. Chọn một món quà đang nhô lên nhé.';
  if (openBtn) openBtn.disabled = true;
  if (gesture) {
    window.setTimeout(() => {
      gesture.inert = true;
    }, 1400);
  }

  playSfx('paper');

  const revealTimeline = gsap.timeline();
  const flapDuration = flap ? (reduceMotion ? 0.01 : 1) : 0;
  if (flap) {
    revealTimeline.to(flap, {
      rotationX: -178,
      transformPerspective: 1200,
      duration: flapDuration,
      ease: 'power3.inOut',
    }, 0)
      .to(flap, {
        opacity: 0,
        duration: reduceMotion ? 0.01 : 0.12,
        ease: 'power1.out',
      }, flapDuration)
      .set(flap, { visibility: 'hidden' });
  }
  if (giftItems.length) {
    revealTimeline.fromTo(
      giftItems,
      { y: reduceMotion ? 0 : 80, opacity: 0, scale: reduceMotion ? 1 : 0.86 },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        duration: reduceMotion ? 0.01 : 0.6,
        stagger: reduceMotion ? 0 : 0.14,
        ease: 'back.out(1.35)',
        clearProps: 'transform,scale',
        onComplete: () => {
          if (giftItems[0]) giftItems[0].classList.add('is-settled');
        },
      },
      flapDuration,
    );
  }

  setTimeout(() => {
    celebrateBurst({ y: 0.6 });
    playSfx('sparkle');
    showToast('Mở thư thành công! Ba món quà nhỏ đã trồi lên ✨');
  }, reduceMotion ? 60 : 950);

  // Tắt camera sau khi mở thư để tiết kiệm pin & bảo mật
  tracker?.stop();
  tracker = null;
  if (cameraPanel) {
    cameraPanel.classList.remove('is-live');
    window.setTimeout(() => cameraPanel.classList.add('is-done'), 500);
  }
  if (cameraOff) {
    const label = cameraOff.querySelector('span:last-child');
    if (label) label.textContent = 'Camera đã tắt';
  }

  // Lưu lại trạng thái để tránh mở lại khi tải lại trang trong cùng phiên
  try {
    sessionStorage.setItem('birthday.opened', '1');
  } catch {
    /* noop */
  }

  void reason;
}

openBtn?.addEventListener('click', () => openEnvelope('fallback'));
envelope?.addEventListener('click', () => openEnvelope('envelope'));
envelope?.addEventListener('keydown', (event) => {
  if (event.target !== envelope) return;

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openEnvelope('keyboard');
  }
});

function expandGift(gift) {
  if (!gift || expandedGift) return;
  expandedGift = gift;
  stage?.classList.add('has-expanded');
  gifts?.classList.add('has-expanded');
  gift.classList.add('is-expanded');
  gift.setAttribute('role', 'region');
  gift.setAttribute('aria-expanded', 'true');
  [...gift.children].forEach((child) => {
    child.inert = false;
    child.removeAttribute('aria-hidden');
  });
  giftItems.forEach((item) => {
    if (item !== gift) item.inert = true;
  });
  gift.querySelector('.gift__close')?.focus();
}

function closeExpandedGift() {
  if (!expandedGift) return;
  const gift = expandedGift;
  expandedGift = null;
  gift.classList.remove('is-expanded');
  gift.setAttribute('role', 'button');
  gift.setAttribute('aria-expanded', 'false');
  [...gift.children].forEach((child) => {
    child.inert = true;
    child.setAttribute('aria-hidden', 'true');
  });
  giftItems.forEach((item) => {
    item.inert = false;
  });
  gifts?.classList.remove('has-expanded');
  stage?.classList.remove('has-expanded');
  gift.focus({ preventScroll: true });
}

giftItems.forEach((gift) => {
  gift.addEventListener('click', (event) => {
    const target = event.target;

    if (target instanceof Element && target.closest('.gift__close')) {
      closeExpandedGift();
      return;
    }

    const clickedWishInput = target === wishInput;
    expandGift(gift);

    if (clickedWishInput) wishInput?.focus();
  });
  gift.addEventListener('keydown', (event) => {
    if (event.target !== gift || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    expandGift(gift);
  });
  gift.querySelector('.gift__close')?.addEventListener('click', (event) => {
    event.stopPropagation();
    closeExpandedGift();
  });
});

gifts?.addEventListener('click', (event) => {
  if (expandedGift && event.target === gifts) closeExpandedGift();
});

/* ------------------------------ Cử chỉ tay ------------------------------ */

function handleGestureStatus(state, message) {
  setCameraState(state, message);
}

function initGesture() {
  if (!cameraVideo || !cameraOverlay) return;
  tracker = startHandTracking({
    video: cameraVideo,
    canvas: cameraOverlay,
    onStatus: handleGestureStatus,
    onHoldProgress: (progress) => {
      setHoldProgress(progress);
      if (progress > 0.02 && progress < 1) {
        if (cameraCaption) cameraCaption.textContent = `Giữ thêm ${Math.ceil((1 - progress) * 1.5 * 10) / 10}s…`;
      }
    },
    onPinchProgress: (progress) => {
      if (opened || !flap) return;
      gsap.set(flap, { rotationX: -progress * 176 });
      if (progress > 0.05) {
        setHoldProgress(progress);
        if (cameraCaption) cameraCaption.textContent = 'Bung tay để mở thư…';
      }
    },
    onOpen: () => {
      playSfx('sparkle');
      openEnvelope('gesture');
    },
  });
}

/* ------------------------------ Polaroid ------------------------------ */

let lastFocused = null;

function openModal() {
  if (!modal || !polaroidImg?.getAttribute('src')) return;
  lastFocused = document.activeElement;
  if (modalImg && polaroidImg) modalImg.src = polaroidImg.src;
  if (modalCaption && polaroidCaption) modalCaption.textContent = polaroidCaption.textContent;
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  modalClose?.focus();
}

function closeModal() {
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.style.overflow = '';
  if (lastFocused instanceof HTMLElement) lastFocused.focus();
}

polaroidBtn?.addEventListener('click', () => {
  if (expandedGift !== $('#gift-photo')) {
    expandGift($('#gift-photo'));
    return;
  }
  openModal();
});
modalClose?.addEventListener('click', closeModal);
modal?.addEventListener('click', (event) => {
  if (event.target instanceof HTMLElement && event.target.hasAttribute('data-close-modal')) closeModal();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeModal();
});

/* ------------------------------ Điều ước ------------------------------ */

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

let sendingWish = false;

function updateCount() {
  if (wishCount && wishInput) wishCount.textContent = String(wishInput.value.length);
}

wishInput?.addEventListener('input', updateCount);

function shakePaper() {
  if (!wishPaper) return;
  if (reduceMotion) return;
  gsap.fromTo(
    wishPaper,
    { x: -8, rotation: -0.4 },
    { x: 0, rotation: 0, duration: 0.6, ease: 'elastic.out(1, 0.35)' },
  );
}

function sealWish(content, timestamp) {
  if (!wishPaper) return;
  wishPaper.classList.add('is-sealed');
  if (wishInput) {
    wishInput.readOnly = true;
    wishInput.blur();
  }
  if (wishSend) wishSend.hidden = true;
  if (wishBadge) wishBadge.textContent = 'Đã gửi';
  if (wishStamp) {
    wishStamp.classList.remove('is-visible');
    void wishStamp.offsetWidth;
    wishStamp.classList.add('is-visible');
  }
  if (wishSent) wishSent.hidden = false;
  if (wishSentTime) {
    const date = timestamp ? new Date(timestamp) : new Date();
    wishSentTime.textContent = Number.isNaN(date.getTime())
      ? 'Điều ước đã được niêm phong và gửi đi.'
      : `Đã niêm phong lúc ${timeFormatter.format(date)}`;
  }
  void content;
}

function unsealWish() {
  if (sendingWish) {
    showToast('Cú trắng đang mang thư đi, chờ một chút rồi viết tiếp nhé!');
    return;
  }
  if (!wishPaper) return;
  wishPaper.classList.remove('is-sealed');
  if (wishInput) {
    wishInput.readOnly = false;
    wishInput.value = '';
    wishInput.focus();
  }
  if (wishSend) {
    wishSend.hidden = false;
    wishSend.disabled = false;
    wishSend.textContent = 'Gửi điều ước';
  }
  if (wishBadge) wishBadge.textContent = 'Chưa gửi';
  if (wishStamp) wishStamp.classList.remove('is-visible');
  if (wishSent) wishSent.hidden = true;
  updateCount();
  playSfx('paper');
}

wishAgain?.addEventListener('click', unsealWish);

/* ------------------------------ Cú trắng đưa thư ------------------------------ */

function spawnSparkle(x, y) {
  if (!flyLayer || reduceMotion) return;
  const sparkle = document.createElement('span');
  sparkle.className = 'sparkle';
  const size = 6 + Math.random() * 12;
  sparkle.style.left = `${x}px`;
  sparkle.style.top = `${y}px`;
  sparkle.style.setProperty('--s', `${size}px`);
  flyLayer.append(sparkle);
  gsap.to(sparkle, {
    x: (Math.random() - 0.5) * 80,
    y: (Math.random() - 0.8) * 70,
    opacity: 0,
    scale: 0.2,
    rotation: Math.random() * 180,
    duration: 0.9 + Math.random() * 0.6,
    ease: 'power2.out',
    onComplete: () => sparkle.remove(),
  });
}

function trailSparkles(duration) {
  if (reduceMotion || !owl) return () => {};
  let last = 0;
  const tick = () => {
    const now = performance.now();
    if (now - last < 55) return;
    last = now;
    const rect = owl.getBoundingClientRect();
    spawnSparkle(rect.left + rect.width / 2, rect.top + rect.height * 0.55);
  };
  gsap.ticker.add(tick);
  const stop = () => gsap.ticker.remove(tick);
  gsap.delayedCall(duration, stop);
  return stop;
}

function deliverWithOwl(content) {
  return new Promise((resolve) => {
    if (!owl || !wishPaper) {
      closeExpandedGift();
      resolve();
      return;
    }
    if (reduceMotion) {
      closeExpandedGift();
      setTimeout(resolve, 300);
      return;
    }

    const paperRect = wishPaper.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const mini = document.createElement('div');
    mini.className = 'mini-letter';
    const text = document.createElement('span');
    text.className = 'mini-letter__text';
    const preview = content.length > 180 ? `${content.slice(0, 180)}…` : content;
    text.textContent = preview;
    const seal = document.createElement('span');
    seal.className = 'mini-letter__seal';
    seal.textContent = '♥';
    mini.append(text, seal);
    mini.style.left = '0px';
    mini.style.top = '0px';
    mini.style.width = `${paperRect.width}px`;
    mini.style.height = `${paperRect.height}px`;
    document.body.append(mini);

    const startX = paperRect.left + paperRect.width / 2;
    const startY = paperRect.top + paperRect.height / 2;
    const owlHeight = owl.getBoundingClientRect().height;
    const pickupX = paperRect.left + paperRect.width * 0.62;
    const pickupY = paperRect.top - owlHeight * 0.22;

    gsap.set(mini, {
      x: startX,
      y: startY,
      xPercent: -50,
      yPercent: -50,
      scale: 1,
      opacity: 0,
      rotation: -2,
    });
    gsap.set(owl, {
      xPercent: -50,
      yPercent: -50,
      x: -owlHeight,
      y: paperRect.top - owlHeight * 0.45,
      opacity: 0,
      rotation: -14,
      scale: 0.9,
    });

    const stopTrail = trailSparkles(6);

    const tl = gsap.timeline({
      defaults: { ease: 'sine.inOut' },
      onComplete: () => {
        stopTrail();
        gsap.to(owl, { opacity: 0, duration: 0.25, onComplete: () => owl.removeAttribute('style') });
        mini.remove();
        resolve();
      },
    });

    tl.to(owl, { opacity: 1, duration: 0.18 }, 0)
      .to(owl, {
        x: pickupX + owlHeight * 1.6,
        y: pickupY - owlHeight * 0.55,
        rotation: 7,
        scale: 1,
        duration: 0.8,
        ease: 'power2.out',
      }, 0)
      .to(owl, {
        x: pickupX,
        y: pickupY,
        rotation: -2,
        duration: 0.58,
        ease: 'power2.inOut',
      }, 0.8)
      .to(owl, { y: pickupY + 8, rotation: 2, duration: 0.22, ease: 'power3.in' }, 1.38)
      .to(mini, { opacity: 1, duration: 0.08 }, 1.38)
      .to(mini, {
        x: pickupX,
        y: pickupY + owlHeight * 0.38,
        scale: 0.28,
        rotation: 5,
        duration: 0.42,
        ease: 'back.out(1.5)',
      }, 1.38)
      .add(() => {
        playSfx('owl');
        closeExpandedGift();
        spawnSparkle(pickupX, pickupY + owlHeight * 0.3);
        spawnSparkle(pickupX + 16, pickupY + owlHeight * 0.2);
      }, 1.8)
      .to(owl, { x: pickupX + 10, y: pickupY - 42, rotation: 8, duration: 0.48, ease: 'power2.out' }, 1.8)
      .to(mini, { x: pickupX + 10, y: pickupY + owlHeight * 0.35, rotation: 8, duration: 0.3 }, 1.8)
      .to(owl, { x: vw + owlHeight, y: -owlHeight, rotation: 23, duration: 1.35, ease: 'power2.in' }, 2.28)
      .to(mini, { x: vw + owlHeight * 0.8, y: -owlHeight * 0.65, rotation: 21, scale: 0.22, duration: 1.3, ease: 'power2.in' }, 2.32)
      .add(() => {
        spawnSparkle(vw * 0.82, vh * 0.16);
        spawnSparkle(vw * 0.9, vh * 0.1);
        playSfx('sparkle');
      });
  });
}

async function handleSendWish() {
  if (sendingWish || !wishInput) return;
  if (wishPaper?.classList.contains('is-sealed')) return;

  const content = wishInput.value.trim();
  if (content.length < 2) {
    showToast('Viết thêm chút nữa nhé, điều ước cần ít nhất 2 ký tự.');
    shakePaper();
    wishInput.focus();
    return;
  }

  sendingWish = true;
  if (wishSend) {
    wishSend.disabled = true;
    wishSend.textContent = 'Đang gửi…';
  }

  try {
    const result = await sendWish(content);
    sealWish(content, result?.timestamp);
    if (wishAgain) wishAgain.disabled = true;
    playSfx('paper');
    celebrateBurst({ y: 0.55 });
    showToast('Điều ước đã được niêm phong. Cú trắng đang tới đón nó!');
    await deliverWithOwl(content);
    showToast('Cú trắng đã mang điều ước của bạn bay đi 🕊️', 4200);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      showToast('Phiên mở quà đã hết hạn. Hãy xác thực lại để gửi điều ước nhé.');
      setTimeout(() => {
        clearSession();
        window.location.assign('/index.html');
      }, 1600);
    } else {
      showToast(error.message || 'Chưa gửi được điều ước. Thử lại giúp mình nhé.');
    }
    shakePaper();
  } finally {
    sendingWish = false;
    if (wishAgain) wishAgain.disabled = false;
    if (wishSend && !wishPaper?.classList.contains('is-sealed')) {
      wishSend.disabled = false;
      wishSend.textContent = 'Gửi điều ước';
    }
  }
}

wishSend?.addEventListener('click', handleSendWish);

// Ctrl/Cmd + Enter để gửi nhanh
wishInput?.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    handleSendWish();
  }
});

/* ------------------------------ Khởi động trang ------------------------------ */

function initOpenedState() {
  // Trong cùng phiên, nếu đã mở thư trước đó thì mở thẳng phần quà.
  try {
    if (sessionStorage.getItem('birthday.opened') === '1') {
      opened = true;
      stage?.classList.add('is-open');
      gifts?.setAttribute('aria-hidden', 'false');
      if (flap) {
        gsap.set(flap, {
          rotationX: -178,
          transformPerspective: 1200,
          opacity: 0,
          visibility: 'hidden',
        });
      }
      giftItems.forEach((item) => {
        item.style.opacity = '1';
      });
      setHoldProgress(1);
      if (gestureHint) gestureHint.textContent = 'Lá thư đã mở. Chọn một món quà đang nhô lên nhé.';
      if (openBtn) openBtn.disabled = true;
      if (cameraPanel) cameraPanel.classList.add('is-done');
      if (gesture) gesture.inert = true;
      return true;
    }
  } catch {
    /* noop */
  }
  return false;
}

async function boot() {
  createStars(document.getElementById('star-field'), 100);
  createBalloons(document.getElementById('balloons'), 9);
  if (owl) owl.src = owlUrl;
  if (cardBody && !cardBody.textContent.trim()) cardBody.textContent = DEFAULT_CARD_MESSAGE;

  if (reduceMotion) {
    gsap.globalTimeline.timeScale(1);
  }

  const token = getToken();
  const alreadyOpened = initOpenedState();

  if (!PREVIEW && !token) {
    window.location.replace('/index.html');
    return;
  }

  if (!alreadyOpened) {
    initGesture();
  }

  if (!reduceMotion) {
    setTimeout(() => {
      confetti({
        particleCount: 70,
        spread: 100,
        startVelocity: 34,
        origin: { y: 0.08 },
        gravity: 0.9,
        scalar: 0.9,
        colors: CONFETTI_COLORS,
        zIndex: 5,
      });
    }, 700);
  }

  if (!PREVIEW || token) {
    try {
      const profile = await getMe();
      fillProfile(profile);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && token && !PREVIEW) {
        clearSession();
        window.location.replace('/index.html');
        return;
      }
      showToast(
        'Không tải được thông tin cá nhân hoá. Trang vẫn mở được với nội dung mặc định nhé.',
        4200,
      );
    }
  }

  // Tự bật nhạc sau tương tác đầu tiên (nếu người dùng chưa tắt)
  const startMusicOnce = (event) => {
    document.removeEventListener('pointerdown', startMusicOnce, true);
    if (event.target instanceof Element && event.target.closest('#sound-toggle')) return;
    if (!musicOn) toggleMusic(true);
  };
  document.addEventListener('pointerdown', startMusicOnce, { once: true, capture: true });
}

boot();

// Dọn dẹp khi rời trang
window.addEventListener('pagehide', () => {
  tracker?.stop();
  sounds.bgm.pause();
  if (localPhotoObjectUrl) URL.revokeObjectURL(localPhotoObjectUrl);
});
