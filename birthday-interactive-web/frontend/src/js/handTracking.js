/**
 * handTracking.js — Nhận diện cử chỉ bàn tay bằng MediaPipe Hands (chạy hoàn toàn
 * trên trình duyệt). Hỗ trợ 2 cách mở thư:
 *   1. Xòe bàn tay (open palm) và giữ 1.5 giây.
 *   2. Chụm ngón cái + ngón trỏ rồi bung ra (pinch to open) — điều khiển góc mở nắp thư.
 */

const HANDS_VERSION = '0.4.1675469240';
const HANDS_SCRIPT = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${HANDS_VERSION}/hands.js`;
const HANDS_ASSET_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${HANDS_VERSION}`;

const HOLD_DURATION_MS = 1500;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const FINGER_TIPS = [8, 12, 16, 20];
const TIP_THRESHOLDS = { 4: 1.15, 8: 1.6, 12: 1.78, 16: 1.6, 20: 1.38 };

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.z || 0);
  return Math.hypot(dx, dy, dz);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-mp="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') resolve();
      else {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Không tải được MediaPipe')), { once: true });
      }
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.mp = src;
    script.addEventListener('load', () => {
      script.dataset.loaded = 'true';
      resolve();
    }, { once: true });
    script.addEventListener('error', () => reject(new Error('Không tải được MediaPipe')), { once: true });
    document.head.append(script);
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * @param {object} options
 * @param {HTMLVideoElement} options.video
 * @param {HTMLCanvasElement} [options.canvas]
 * @param {(progress:number)=>void} [options.onHoldProgress]
 * @param {(progress:number)=>void} [options.onPinchProgress]
 * @param {()=>void} [options.onOpen]
 * @param {(state:string, message:string)=>void} [options.onStatus]
 * @returns {{stop:()=>void, isRunning:()=>boolean}}
 */
export function startHandTracking({
  video,
  canvas,
  onHoldProgress,
  onPinchProgress,
  onOpen,
  onStatus,
}) {
  let stream = null;
  let hands = null;
  let rafId = null;
  let running = false;
  let busy = false;
  let stopped = false;

  let holdStart = 0;
  let lastHoldReport = 0;
  let pinchArmed = false;
  let pinchCompleted = false;
  let lastPinchReport = -1;
  let lastResultsAt = 0;

  const ctx = canvas ? canvas.getContext('2d') : null;

  const status = (state, message) => onStatus?.(state, message);
  const reportHold = (value) => {
    if (Math.abs(value - lastHoldReport) < 0.02 && value !== 0 && value !== 1) return;
    lastHoldReport = value;
    onHoldProgress?.(value);
  };
  const reportPinch = (value) => {
    if (Math.abs(value - lastPinchReport) < 0.02 && value > 0 && value < 1) return;
    lastPinchReport = value;
    onPinchProgress?.(value);
  };

  function drawHands(landmarks) {
    if (!ctx || !canvas || !video) return;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    if (!landmarks || landmarks.length === 0) return;

    landmarks.forEach((hand) => {
      ctx.strokeStyle = 'rgba(255, 230, 172, 0.85)';
      ctx.lineWidth = Math.max(2, width / 260);
      ctx.lineCap = 'round';
      CONNECTIONS.forEach(([from, to]) => {
        ctx.beginPath();
        ctx.moveTo(hand[from].x * width, hand[from].y * height);
        ctx.lineTo(hand[to].x * width, hand[to].y * height);
        ctx.stroke();
      });

      hand.forEach((point, index) => {
        const isTip = [4, 8, 12, 16, 20].includes(index);
        ctx.beginPath();
        ctx.fillStyle = isTip ? '#ff9ab8' : '#fff6e0';
        ctx.arc(point.x * width, point.y * height, isTip ? width / 90 : width / 130, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  function updateGesture(landmarks, now) {
    if (!landmarks || landmarks.length === 0) {
      holdStart = 0;
      pinchArmed = false;
      pinchCompleted = false;
      reportHold(0);
      reportPinch(0);
      drawHands([]);
      return;
    }

    const hand = landmarks[0];
    drawHands(landmarks);

    const palm = Math.max(0.001, distance(hand[0], hand[9]));

    const fingersExtended = FINGER_TIPS.every((tip) => {
      const pip = tip - 2;
      const threshold = TIP_THRESHOLDS[tip] || 1.6;
      return distance(hand[0], hand[tip]) > palm * threshold &&
        distance(hand[0], hand[tip]) > distance(hand[0], hand[pip]) * 1.12;
    });
    const thumbExtended = distance(hand[0], hand[4]) > palm * TIP_THRESHOLDS[4];
    const openPalm = fingersExtended && thumbExtended;

    if (openPalm) {
      if (!holdStart) holdStart = now;
      const progress = clamp((now - holdStart) / HOLD_DURATION_MS, 0, 1);
      reportHold(progress);
      if (progress >= 1 && !pinchCompleted) {
        pinchCompleted = true;
        holdStart = 0;
        reportHold(1);
        onOpen?.();
      }
    } else {
      holdStart = 0;
      reportHold(0);
    }

    // Cử chỉ chụm – bung
    const pinchRatio = distance(hand[4], hand[8]) / palm;
    if (pinchRatio < 0.42) {
      pinchArmed = true;
      pinchCompleted = false;
      reportPinch(0);
      return;
    }
    if (pinchArmed && !pinchCompleted) {
      const openness = clamp((pinchRatio - 0.4) / 0.82, 0, 1);
      reportPinch(openness);
      if (openness >= 0.96) {
        pinchCompleted = true;
        pinchArmed = false;
        onOpen?.();
      }
    }
  }

  function onResults(results) {
    if (stopped) return;
    lastResultsAt = performance.now();
    const now = lastResultsAt;
    const landmarks = results.multiHandLandmarks || [];
    updateGesture(landmarks, now);
    if (!running) {
      running = true;
      status('ready', 'Camera đã sẵn sàng · xòe bàn tay nhé');
    }
  }

  async function pump() {
    if (stopped) return;
    if (hands && video.readyState >= 2 && !busy && document.visibilityState === 'visible') {
      busy = true;
      try {
        await hands.send({ image: video });
      } catch {
        /* bỏ qua frame lỗi */
      } finally {
        busy = false;
      }
    }
    rafId = requestAnimationFrame(pump);
  }

  async function init() {
    if (!navigator.mediaDevices?.getUserMedia) {
      status('no-camera', 'Thiết bị không hỗ trợ camera · dùng nút Mở thư');
      return;
    }
    if (!window.isSecureContext) {
      status('no-camera', 'Camera cần HTTPS hoặc localhost · dùng nút Mở thư');
      return;
    }

    status('loading', 'Đang xin quyền camera…');

    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch (error) {
        if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') throw error;
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      video.srcObject = stream;
      video.muted = true;
      await video.play().catch(() => {});
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
        video.srcObject = null;
        return;
      }
    } catch (error) {
      const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError';
      status(
        'no-camera',
        denied
          ? 'Bạn chưa cấp quyền camera · dùng nút Mở thư'
          : 'Không mở được camera · dùng nút Mở thư',
      );
      return;
    }

    status('loading', 'Đang tải thư viện nhận diện bàn tay…');

    try {
      await loadScript(HANDS_SCRIPT);
      if (stopped) return;
      if (!window.Hands) throw new Error('Thiếu MediaPipe Hands');
      hands = new window.Hands({ locateFile: (file) => `${HANDS_ASSET_BASE}/${file}` });
      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 0,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6,
        selfieMode: false,
      });
      hands.onResults(onResults);
    } catch {
      status('error', 'Không tải được thư viện cử chỉ · dùng nút Mở thư');
      return;
    }

    if (stopped) return;
    status('live', 'Đang tìm bàn tay trước camera…');
    rafId = requestAnimationFrame(pump);

    // Nếu 12 giây không thấy bàn tay, nhắc người dùng dùng nút dự phòng
    setTimeout(() => {
      if (!stopped && !running) {
        status('live', 'Chưa thấy bàn tay · hoặc bấm nút Mở thư');
      }
    }, 12000);
  }

  function stop() {
    stopped = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    if (video) {
      video.srcObject = null;
      video.style.opacity = '';
    }
    try {
      hands?.close?.();
    } catch {
      /* noop */
    }
    hands = null;
  }

  init();

  return {
    stop,
    isRunning: () => running,
    lastSeenAt: () => lastResultsAt,
  };
}
