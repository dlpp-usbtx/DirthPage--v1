# Birthday Interactive Web 🎂

Trang web chúc mừng sinh nhật tương tác: xác thực người nhận bằng 4 thông tin,
mở phong bì 3D bằng **cử chỉ xòe bàn tay** trước webcam (MediaPipe Hands), nhận 3 món quà
(ảnh kỷ niệm, thiệp chúc mừng, giấy viết điều ước) và gửi điều ước theo **cánh cú trắng**
lên server.

Toàn bộ hiệu ứng chạy client-side, dữ liệu điều ước lưu ở backend Python.

---

## 1. Tính năng chính

| Giai đoạn | Tính năng |
| :--- | :--- |
| **Xác thực** | Form 4 trường (họ tên, ngày sinh, quê quán, trường đại học). Quê quán chọn từ danh sách 34 tỉnh/thành sau sắp xếp; trường chọn trong danh sách đại học tại TP.HCM. |
| **Trang chúc mừng** | Nền trời đêm, neon “Happy Birthday”, bóng bay, pháo giấy, phong bì 3D phát sáng. |
| **Cử chỉ tay** | Xòe bàn tay giữ 1.5 giây **hoặc** chụm–bung ngón cái/ngón trỏ để mở thư. Có nút dự phòng nếu không có camera. |
| **3 món quà** | Sau khi mở thư, ba món quà nhô ra một phần từ phong bì; bấm từng món để xem đầy đủ. |
| **Gửi điều ước** | Niêm phong bằng con dấu, cú trắng bay vào quắp thư và bay đi, để lại vệt lấp lánh. Điều ước lưu vào database. |
| **Trang admin** | Nhập `ADMIN_SECRET_KEY` để xem toàn bộ điều ước kèm thời gian gửi. |

**Tài khoản demo** (tự tạo khi database trống):

```
Họ và tên:       Nguyễn Văn A
Ngày sinh:       20/10/2000
Quê quán:        Thành phố Hồ Chí Minh
Trường đại học:  Trường Đại học Bách khoa, ĐHQG-HCM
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
├── Dockerfile                    # Build frontend và chạy backend cùng một dịch vụ
└── .dockerignore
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

### 4.3. Chạy frontend qua backend trên một cổng duy nhất

```bash
cd frontend && npm run build
cd ../backend && uvicorn main:app --host 0.0.0.0 --port 8000
```

Nếu tồn tại `frontend/dist`, FastAPI tự phục vụ luôn giao diện tại
<http://127.0.0.1:8000/>. Có thể đặt đường dẫn khác bằng `FRONTEND_DIST`.

> **Camera cần HTTPS (hoặc localhost).** Khi deploy lên tên miền, hãy dùng HTTPS,
> nếu không trình duyệt sẽ chặn `getUserMedia` và trang sẽ dùng nút “Mở thư ngay”.

---

Sau khi build, Uvicorn tự phục vụ `frontend/dist` ở cổng 8000. Không cần chạy thêm Vite
để xem website; chỉ chạy `npm run dev` khi đang phát triển giao diện và cần hot reload.
Nếu chưa build (hoặc chưa có `frontend/dist`), backend chỉ cung cấp API.

## 5. Tuỳ biến nội dung và database

### Sửa người nhận trong database

Database mặc định là `backend/birthday.db`. Dùng CLI quản lý từ thư mục `backend`:

```bash
python seed.py --list
python seed.py --edit 1 --province "Tỉnh Đồng Nai" \
  --university "Trường Đại học Kinh tế TP.HCM" \
  --photo "/src/assets/images/photo-01.svg" \
  --photo-caption "Một ngày đáng nhớ"
python seed.py --add --name "Trần Bảo Ngọc" --birth 15/08/2002 \
  --province "Tỉnh Đồng Nai" \
  --university "Trường Đại học Kinh tế TP.HCM" \
  --photo-caption "Một ngày đáng nhớ"
```

`--edit` chỉ cập nhật các trường truyền vào; xem ID trước bằng `--list`. Muốn sửa
trực tiếp bằng SQL, mở SQLite bằng DB Browser for SQLite hoặc chạy:

```sql
UPDATE users
SET province = 'Tỉnh Đồng Nai',
    university = 'Trường Đại học Kinh tế TP.HCM',
    photo_url = '/src/assets/images/photo-01.svg',
    photo_caption = 'Một ngày đáng nhớ'
WHERE id = 1;
```

Sao lưu `birthday.db` trước khi sửa/xoá dữ liệu. `python seed.py --reset` xoá toàn bộ
người nhận và điều ước rồi tạo lại mẫu. Không dùng lệnh này trên dữ liệu thật.

### Sửa danh sách lựa chọn trong form

Danh sách 34 tỉnh/thành và danh sách trường đại học TP.HCM được định nghĩa trong
[`frontend/src/js/form-options.js`](./frontend/src/js/form-options.js). Thêm/sửa tên
trường trong `HCMC_UNIVERSITIES`; các bản ghi trong database phải dùng cùng tên để
xác thực khớp. Danh sách là dữ liệu tĩnh trong mã nguồn, cần cập nhật thủ công khi
tên trường hoặc đơn vị hành chính thay đổi.

### Sửa người nhận / nội dung cá nhân hoá

```bash
cd backend
python seed.py --list
python seed.py --reset                 # xoá hết rồi tạo lại người mẫu
python seed.py --add --name "Trần Bảo Ngọc" --birth 15/08/2002 \
  --province "Tỉnh Đồng Nai" \
  --university "Trường Đại học Kinh tế TP.HCM" \
  --photo "https://.../anh.jpg" \
  --photo-caption "Chiều cuối tuần ở Hồ Gươm" \
  --card-message "Chúc cậu tuổi mới..." \
  --card-signature "— Một người bạn"
```

- Ảnh và caption trong trang quà được đọc từ `photo_url` và `photo_caption` của
  bản ghi người nhận. Sửa ảnh/caption hiện có mà không xoá điều ước:

  ```bash
  python seed.py --edit 1 --photo "/src/assets/images/photo-01.svg" \
    --photo-caption "Một ngày đáng nhớ"
  ```

#### Dùng ảnh lưu trên máy chạy backend

Đường dẫn tuyệt đối trên máy không thể được tải trực tiếp bởi trình duyệt. Để dùng
ảnh local, backend sẽ gửi ảnh qua endpoint có token xác thực, nhưng chỉ khi ảnh nằm
trong thư mục được cho phép:

1. Tạo một thư mục riêng cho ảnh, ví dụ `D:\BirthdayPhotos`, rồi sao chép ảnh vào đó.
2. Thêm vào `backend/.env` (dùng dấu `/` trong đường dẫn Windows):

   ```dotenv
   PHOTO_ALLOWED_DIR=D:/BirthdayPhotos
   ```

3. Lưu đường dẫn tuyệt đối của ảnh vào `photo_url`, ví dụ:

   ```bash
   cd backend
   python seed.py --edit 1 --photo "D:/BirthdayPhotos/anh-sinh-nhat.jpg"
   ```

   Hoặc sửa trực tiếp bằng SQL:

   ```sql
   UPDATE users
   SET photo_url = 'D:/BirthdayPhotos/anh-sinh-nhat.jpg',
       photo_caption = 'Một ngày đáng nhớ'
   WHERE id = 1;
   ```

4. Khởi động lại backend. Trình duyệt cần mở trang qua backend/Vite proxy và có
   phiên đã xác thực; không mở file ảnh trực tiếp.

Chỉ các file ảnh phổ biến như JPEG, PNG, GIF, WebP và BMP được phục vụ; SVG bị
từ chối. Backend từ chối đường dẫn nằm ngoài `PHOTO_ALLOWED_DIR`. Khi deploy lên
máy chủ hoặc Docker, đường dẫn trên máy cá nhân như `D:\BirthdayPhotos` không tồn
tại ở đó: hãy đưa ảnh vào volume/thư mục được mount trên máy chủ, đặt
`PHOTO_ALLOWED_DIR` tương ứng và cập nhật `photo_url` thành đường dẫn bên trong
máy chủ. Không dùng thư mục ảnh cá nhân chung làm vùng cho phép.

- `--photo` nhận URL tuyệt đối hoặc đường dẫn tĩnh. Với ảnh riêng, đặt file vào
  `frontend/public/images/anh.jpg` và lưu URL `/images/anh.jpg`; Vite sẽ giữ
  nguyên đường dẫn này khi build. Ảnh mẫu trong `frontend/src/assets` được
  bundle tự động.
- Có thể sửa nội dung cá nhân hoá của từng bản ghi bằng `python seed.py --edit ID`.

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
  "province": "Thành phố Hồ Chí Minh",
  "university": "Trường Đại học Bách khoa, ĐHQG-HCM"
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
   - Họ tên: so khớp mờ bằng `difflib` (ngưỡng 0.84), ưu tiên trường hợp chỉ khác khoảng trắng.
   - Quê quán và trường đại học: so khớp theo lựa chọn trong danh sách.
   - Ngày sinh: chấp nhận `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, `YYYY-MM-DD`.
3. Chọn bản ghi có tổng điểm khớp cao nhất, đếm số trường sai:
   - `0` → cấp token HMAC (mặc định 6 giờ), lưu vào `sessionStorage`.
   - `1–2` → trả về tên trường sai + gợi ý riêng.
   - `> 2` → yêu cầu nhập lại.
4. Token được ký bằng `SECRET_KEY`; mọi request gửi điều ước đều xác thực token
   nên không thể gửi hộ người khác bằng cách sửa `user_id`.

> `nickname` và `secret_word` vẫn còn trong schema để tương thích dữ liệu cũ; xác thực
> hiện dùng `province` và `university`. `nickname` vẫn được dùng làm tên hiển thị nếu có.

---

## 8. Cử chỉ mở thư

- **Xòe bàn tay:** cả 5 ngón duỗi thẳng, giữ liên tục 1.5 giây → nắp phong bì bật mở.
  Vòng tròn tiến độ ở góc camera và thanh tiến độ dưới phong bì cho biết đã giữ bao lâu.
- **Chụm – bung:** chụm ngón cái và ngón trỏ, rồi bung rộng; góc mở nắp thư chạy theo
  khoảng cách hai ngón.
- **Dự phòng:** nút “Mở thư ngay” luôn hiển thị. Camera tự tắt sau khi thư mở để tiết kiệm pin.
- MediaPipe được tải từ CDN; nếu offline hoặc thiết bị không hỗ trợ, trang tự chuyển sang
  chế độ nút bấm và không báo lỗi khó hiểu.
- Sau khi mở, phong bì vẫn mở; bấm một trong ba món quà đang nhô lên để xem toàn bộ.
  Bấm nút × hoặc vùng tối bên ngoài để đóng món quà.

---

## 9. Deploy từ GitHub

GitHub lưu mã nguồn; **GitHub Pages không chạy được FastAPI hoặc database**. Để deploy
đầy đủ, đẩy repo lên GitHub rồi kết nối repo với dịch vụ container như Render:

1. Tạo repo trên GitHub và đẩy mã nguồn (không đưa `.env` hoặc `*.db` lên GitHub):

   ```bash
   git init
   git add .
   git commit -m "Prepare birthday app"
   git branch -M main
   git remote add origin https://github.com/<tai-khoan>/<ten-repo>.git
   git push -u origin main
   ```

2. Trên Render, tạo **New Web Service** từ repo, chọn runtime **Docker** và thư mục
   gốc `birthday-interactive-web` (Dockerfile đã có sẵn).
3. Khai báo biến môi trường `SECRET_KEY` và `ADMIN_SECRET_KEY` bằng giá trị ngẫu nhiên
   mạnh; đặt `AUTO_SEED=0`.
4. Gắn persistent disk tại `/var/data`, đặt `DATABASE_URL=sqlite:////var/data/birthday.db`.
   Nếu không gắn ổ lưu trữ bền vững, SQLite có thể mất dữ liệu khi dịch vụ được tạo lại.
5. Sau deploy, dùng Shell của dịch vụ để thêm người nhận thật:

   ```bash
   python seed.py --add --name "Tên người nhận" --birth 20/10/2000 \
     --province "Thành phố Hồ Chí Minh" \
     --university "Trường Đại học Bách khoa, ĐHQG-HCM"
   ```

Mở URL HTTPS do dịch vụ cấp; frontend và API cùng một origin nên không cần cấu hình CORS
thêm. Khi cập nhật mã, push commit mới lên GitHub để dịch vụ tự build/deploy lại. Nếu
chỉ deploy frontend lên GitHub Pages thì cần một backend riêng, cấu hình `VITE_API_BASE`
và vẫn phải lưu database ở backend.

## 10. Bảo mật & lưu ý triển khai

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

## 11. Xử lý sự cố

| Hiện tượng | Cách xử lý |
| :--- | :--- |
| “Không kết nối được máy chủ” | Backend chưa chạy hoặc sai cổng. Kiểm tra `uvicorn` và proxy Vite khi dev. |
| Camera không mở | Cần HTTPS/localhost và quyền camera. Dùng nút “Mở thư ngay”. |
| Cử chỉ không nhận | Đủ sáng, đưa cả bàn tay vào khung, giữ cách camera 40–80 cm. |
| Font viết tay không đúng | Phần điều ước/caption dùng font viết tay có sẵn trên hệ điều hành để hỗ trợ dấu tiếng Việt, không phụ thuộc Google Fonts. |
| Trang chúc mừng tự quay về form | Token hết hạn hoặc chưa xác thực. Nhập lại 4 trường. |
| Muốn xem thử giao diện không cần token | Thêm `?preview=1` vào URL `celebration.html` (chỉ dùng khi phát triển). |

---

## 12. Ghi chú kỹ thuật

- Build nhiều trang bằng `rollupOptions.input` trong `vite.config.js`.
- Âm thanh được tổng hợp bằng Python (sine + envelope) nên không cần file bản quyền.
- Hiệu ứng tôn trọng `prefers-reduced-motion`: giảm animation, bỏ pháo giấy và chuyến bay của cú.
- Toàn bộ nội dung do người dùng nhập (điều ước) được render bằng `textContent`
  ở trang admin để tránh XSS.
