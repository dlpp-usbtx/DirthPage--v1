# Birthday Interactive Web 🎂

Trang web chúc mừng sinh nhật tương tác: xác thực người nhận bằng 4 câu hỏi thân quen,
mở phong bì 3D bằng **cử chỉ xòe bàn tay** trước webcam (MediaPipe Hands), nhận 3 món quà
(ảnh kỷ niệm, thiệp chúc mừng, giấy viết điều ước) và gửi điều ước theo **cánh cú trắng**
lên server.

Toàn bộ hiệu ứng chạy client-side, dữ liệu điều ước lưu ở backend Python.

---

## 1. Tính năng chính

| Giai đoạn | Tính năng |
| :--- | :--- |
| **Xác thực** | Form 4 trường (họ tên, ngày sinh, biệt danh, từ khoá bí mật). Sai 1–2 trường → báo đúng trường kèm gợi ý; sai nhiều hơn → yêu cầu thử lại. Có rate-limit chống dò. |
| **Trang chúc mừng** | Nền trời đêm, neon “Happy Birthday”, bóng bay, pháo giấy, phong bì 3D phát sáng. |
| **Cử chỉ tay** | Xòe bàn tay giữ 1.5 giây **hoặc** chụm–bung ngón cái/ngón trỏ để mở thư. Có nút dự phòng nếu không có camera. |
| **3 món quà** | Polaroid (bấm để phóng to), thiệp chúc mừng, giấy kẻ ngang viết điều ước theo phông chữ viết tay. |
| **Gửi điều ước** | Niêm phong bằng con dấu, cú trắng bay vào quắp thư và bay đi, để lại vệt lấp lánh. Điều ước lưu vào database. |
| **Trang admin** | Nhập `ADMIN_SECRET_KEY` để xem toàn bộ điều ước kèm thời gian gửi. |

**Tài khoản demo** (tự tạo khi database trống):

```
Họ và tên:      Nguyễn Văn A
Ngày sinh:      20/10/2000
Biệt danh:      Bé Mỡ
Từ khoá bí mật: Đà Lạt
```

---

## 2. Công nghệ

- **Frontend:** HTML5, CSS3 thuần (design tokens + keyframes), JavaScript ES modules, Vite.
- **Hiệu ứng:** GSAP, Canvas Confetti, CSS 3D Transform.
- **Thị giác máy tính:** MediaPipe Hands (WASM/WebGL, tải từ jsDelivr, chạy trong trình duyệt).
- **Backend:** FastAPI + SQLAlchemy 2, Pydantic 2.
- **Database:** SQLite mặc định (đổi sang PostgreSQL bằng `DATABASE_URL`).

---

## 3. Cấu trúc thư mục

```text
birthday-interactive-web/
├── frontend/
│   ├── package.json
│   ├── vite.config.js            # Multi-page build + proxy /api khi dev
│   ├── index.html                # Trang 1: xác thực
│   ├── celebration.html          # Trang 2: chúc mừng & mở quà
│   ├── admin.html                # Trang phụ: xem lại điều ước
│   ├── public/favicon.svg
│   └── src/
│       ├── assets/
│       │   ├── images/           # photo-01.svg, owl.svg
│       │   ├── audio/            # birthday.wav, owl.wav, paper.wav, sparkle.wav
│       │   └── generate_assets.py# Script sinh lại toàn bộ âm thanh
│       ├── css/
│       │   ├── main.css          # Token, nền trời, nút, camera, modal, admin
│       │   ├── form.css          # Form xác thực, tooltip lỗi, hiệu ứng rung
│       │   └── letter.css        # Phong bì 3D, 3 món quà, cú trắng
│       └── js/
│           ├── api.js            # Gọi API + quản lý token phiên
│           ├── auth.js           # Validate form, hiển thị lỗi từng trường
│           ├── handTracking.js   # MediaPipe Hands + logic cử chỉ
│           └── animation.js      # Khởi động trang, GSAP, gửi điều ước, cú bay
└── backend/
    ├── requirements.txt
    ├── main.py                   # FastAPI app + endpoints
    ├── database.py               # Engine, session, Base
    ├── models.py                 # User, Wish
    ├── schemas.py                # Pydantic request/response
    ├── crud.py                   # So khớp mờ + token HMAC + truy vấn
    ├── seed.py                   # CLI thêm/sửa người nhận, reset dữ liệu
    └── .env.example
```

---

## 4. Chạy dự án

### Yêu cầu

- Python 3.10+
- Node.js 18+ (khuyến nghị 20+)

### 4.1. Backend

```bash
cd birthday-interactive-web/backend

# Tạo môi trường ảo
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env      # Windows: copy .env.example .env
# Mở .env và đổi SECRET_KEY + ADMIN_SECRET_KEY

uvicorn main:app --reload --port 8000
```

- API: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/api/health>
- Lần chạy đầu tiên sẽ tự tạo SQLite `backend/birthday.db` và người nhận mẫu
  (tắt bằng `AUTO_SEED=0`).

### 4.2. Frontend

```bash
cd birthday-interactive-web/frontend
npm install
npm run dev
```

Mở <http://localhost:5173>. Vite proxy `/api` sang `http://127.0.0.1:8000`
(có thể đổi bằng biến `VITE_API_PROXY` khi chạy `npm run dev`).

### 4.3. Chạy production trên một cổng duy nhất

```bash
cd frontend && npm run build
cd ../backend && uvicorn main:app --host 0.0.0.0 --port 8000
```

Nếu tồn tại `frontend/dist`, FastAPI tự phục vụ luôn giao diện tại
<http://127.0.0.1:8000/>. Có thể đặt đường dẫn khác bằng `FRONTEND_DIST`.

> **Camera cần HTTPS (hoặc localhost).** Khi deploy lên tên miền, hãy dùng HTTPS,
> nếu không trình duyệt sẽ chặn `getUserMedia` và trang sẽ dùng nút “Mở thư ngay”.

---

## 5. Tuỳ biến nội dung

### Đổi người nhận / thông tin xác thực

```bash
cd backend
python seed.py --list
python seed.py --reset                 # xoá hết rồi tạo lại người mẫu
python seed.py --add --name "Trần Bảo Ngọc" --birth 15/08/2002 \
  --nickname "Ngố" --secret "Hồ Gươm" \
  --photo "https://.../anh.jpg" \
  --photo-caption "Chiều cuối tuần ở Hồ Gươm" \
  --card-message "Chúc cậu tuổi mới..." \
  --card-signature "— Một người bạn"
```

- `--photo` nhận URL tuyệt đối hoặc đường dẫn tĩnh (ví dụ `/assets/anh.jpg`
  khi đã copy ảnh vào `frontend/dist/assets/`).
- Gợi ý khi nhập sai nằm ở cột `nickname_hint` / `secret_word_hint`.
- Có thể sửa trực tiếp trong DB hoặc thêm user bằng SQL.

### Đổi nhạc, tiếng cú, tiếng mở thư

Sửa `frontend/src/assets/generate_assets.py` rồi chạy:

```bash
python frontend/src/assets/generate_assets.py
```

### Đổi giao diện

Toàn bộ màu sắc, font, bán kính… nằm ở `:root` trong `frontend/src/css/main.css`.
Phong bì và hiệu ứng quà nằm trong `letter.css`.

---

## 6. Đặc tả API

### `POST /api/verify`

```json
{
  "full_name": "Nguyễn Văn A",
  "birth_date": "20/10/2000",
  "nickname": "Bé Mỡ",
  "secret_word": "Đà Lạt"
}
```

- `200` + `status: "success"` + `token` + `redirect_url` khi khớp cả 4 trường.
- `200` + `status: "partial_match"` + `errors: { field: "gợi ý" }` khi sai 1–2 trường.
- `200` + `status: "failed"` khi sai nhiều hơn 2 trường.
- `422` khi thiếu trường bắt buộc, `429` khi thử quá nhanh.

### `GET /api/me`

Header `X-Access-Token: <token>` (hoặc `Authorization: Bearer <token>`).
Trả về tên hiển thị, ảnh, nội dung thiệp để cá nhân hoá trang chúc mừng.

### `POST /api/wishes`

```json
{ "wish_content": "Chúc tuổi mới thật nhiều sức khoẻ!" }
```

Bắt buộc token phiên mở quà. Response:

```json
{ "status": "saved", "wish_id": 101, "timestamp": "2026-12-12T07:00:00Z" }
```

### `GET /api/admin/wishes?secret_key=...`

Trả về danh sách điều ước mới nhất trước, kèm họ tên, biệt danh, thời gian gửi.
Mã sai → `401`.

---

## 7. Cách xác thực hoạt động

1. Chuẩn hoá mọi trường: Unicode NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng.
2. So khớp từng trường:
   - Họ tên / biệt danh / từ khoá: so khớp mờ bằng `difflib` (ngưỡng 0.84),
     ưu tiên trường hợp chỉ khác khoảng trắng.
   - Ngày sinh: chấp nhận `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, `YYYY-MM-DD`.
3. Chọn bản ghi có tổng điểm khớp cao nhất, đếm số trường sai:
   - `0` → cấp token HMAC (mặc định 6 giờ), lưu vào `sessionStorage`.
   - `1–2` → trả về tên trường sai + gợi ý riêng.
   - `> 2` → yêu cầu nhập lại.
4. Token được ký bằng `SECRET_KEY`; mọi request gửi điều ước đều xác thực token
   nên không thể gửi hộ người khác bằng cách sửa `user_id`.

> Ghi chú: bảng `users` giữ nguyên các cột `university`, `province` theo tài liệu kiến trúc
> và bổ sung `nickname`, `secret_word` (cùng các cột gợi ý, ảnh, thiệp) để khớp luồng
> xác thực 4 trường ở Giai đoạn 1.

---

## 8. Cử chỉ mở thư

- **Xòe bàn tay:** cả 5 ngón duỗi thẳng, giữ liên tục 1.5 giây → nắp phong bì bật mở.
  Vòng tròn tiến độ ở góc camera và thanh tiến độ dưới phong bì cho biết đã giữ bao lâu.
- **Chụm – bung:** chụm ngón cái và ngón trỏ, rồi bung rộng; góc mở nắp thư chạy theo
  khoảng cách hai ngón.
- **Dự phòng:** nút “Mở thư ngay” luôn hiển thị. Camera tự tắt sau khi thư mở để tiết kiệm pin.
- MediaPipe được tải từ CDN; nếu offline hoặc thiết bị không hỗ trợ, trang tự chuyển sang
  chế độ nút bấm và không báo lỗi khó hiểu.

---

## 9. Bảo mật & lưu ý triển khai

- Đổi `SECRET_KEY` và `ADMIN_SECRET_KEY` trong `.env` trước khi deploy.
- Đặt `AUTO_SEED=0` khi chạy thật để không tạo người nhận mẫu.
- Token sống 6 giờ (`TOKEN_TTL_SECONDS`), chỉ lưu trong `sessionStorage` của tab.
- `/api/verify` có rate-limit 15 lượt/phút/IP (in-memory, đủ cho quy mô cá nhân).
- Database mặc định là SQLite; nếu deploy nhiều người dùng, chuyển sang PostgreSQL
  và chạy sau reverse proxy có HTTPS.
- Trang admin chỉ bảo vệ bằng mã bí mật trong query string như đặc tả — phù hợp cho
  công cụ cá nhân, không nên dùng cho hệ thống nhiều quản trị viên.
- Không commit `.env` và `*.db` (đã có trong `.gitignore`).

---

## 10. Xử lý sự cố

| Hiện tượng | Cách xử lý |
| :--- | :--- |
| “Không kết nối được máy chủ” | Backend chưa chạy hoặc sai cổng. Kiểm tra `uvicorn` và proxy Vite. |
| Camera không mở | Cần HTTPS/localhost và quyền camera. Dùng nút “Mở thư ngay”. |
| Cử chỉ không nhận | Đủ sáng, đưa cả bàn tay vào khung, giữ cách camera 40–80 cm. |
| Font viết tay không đúng | Google Fonts bị chặn; trang tự fallback sang font cursive của hệ điều hành. |
| Trang chúc mừng tự quay về form | Token hết hạn hoặc chưa xác thực. Nhập lại 4 trường. |
| Muốn xem thử giao diện không cần token | Thêm `?preview=1` vào URL `celebration.html` (chỉ dùng khi phát triển). |

---

## 11. Ghi chú kỹ thuật

- Build nhiều trang bằng `rollupOptions.input` trong `vite.config.js`.
- Âm thanh được tổng hợp bằng Python (sine + envelope) nên không cần file bản quyền.
- Hiệu ứng tôn trọng `prefers-reduced-motion`: giảm animation, bỏ pháo giấy và chuyến bay của cú.
- Toàn bộ nội dung do người dùng nhập (điều ước) được render bằng `textContent`
  ở trang admin để tránh XSS.
