# DirthPage — Món quà sinh nhật tương tác

Đây là kho mã cho trang web chúc mừng sinh nhật tương tác, được xây dựng theo tài liệu
kiến trúc trong [`tailieu_kientruc_trangweb.md`](./tailieu_kientruc_trangweb.md).

Ứng dụng hoàn chỉnh nằm trong thư mục [`birthday-interactive-web/`](./birthday-interactive-web/):

- **Frontend:** HTML + CSS thuần + JavaScript ES module, đóng gói bằng Vite, hiệu ứng
  GSAP & Canvas Confetti, nhận diện cử chỉ tay bằng MediaPipe Hands.
- **Backend:** FastAPI + SQLAlchemy + SQLite, xác thực 4 trường thông tin, cấp token
  phiên và lưu điều ước.

Hướng dẫn cài đặt, chạy, tuỳ biến nội dung và đặc tả API nằm tại
[`birthday-interactive-web/README.md`](./birthday-interactive-web/README.md).

## Chạy nhanh

```bash
# 1) Backend
cd birthday-interactive-web/backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# 2) Frontend (cửa sổ khác)
cd birthday-interactive-web/frontend
npm install
npm run dev
```

Mở <http://localhost:5173>.

Tài khoản demo (tự tạo khi database trống):

| Trường | Giá trị |
| :--- | :--- |
| Họ và tên | `Nguyễn Văn A` |
| Ngày sinh | `20/10/2000` |
| Biệt danh | `Bé Mỡ` |
| Từ khoá bí mật | `Đà Lạt` |
| Mã quản trị | `doi-mat-khau-nay` (đổi trong `.env`) |

Chạy production trên một cổng duy nhất:

```bash
cd birthday-interactive-web/frontend && npm run build
cd ../backend && uvicorn main:app --host 0.0.0.0 --port 8000
```

Sau đó mở <http://127.0.0.1:8000>.

> Camera cần HTTPS hoặc `localhost`. Trang luôn có nút “Mở thư ngay” dự phòng.
