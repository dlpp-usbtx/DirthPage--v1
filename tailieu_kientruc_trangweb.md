# Tài Liệu Kiến Trúc Hệ Thống: Ứng Dụng Web Chúc Mừng Sinh Nhật Tương Tác

## 1. Tổng Quan Dự Án
Ứng dụng web chúc mừng sinh nhật được thiết kế nhằm mang lại trải nghiệm cá nhân hóa, bất ngờ và tương tác cao cho người dùng thông qua việc kết hợp giữa xác thực thông tin thông minh, hiệu ứng đồ họa web và công nghệ thị giác máy tính (Computer Vision).

### Công Nghệ Sử Dụng (Tech Stack)
* **Frontend:** HTML5, CSS3 (SCSS/TailwindCSS), JavaScript (ES6+), Node.js (môi trường build/bundler như Vite hoặc Webpack, và quản lý package).
* **Thị giác máy tính (Client-side):** MediaPipe Hands (Google) chạy trực tiếp trên trình duyệt qua WebAssembly/WebGL để đảm bảo tốc độ phản hồi thời gian thực (real-time) và giảm tải cho server.
* **Hiệu ứng & Hoạt ảnh:** CSS3 Keyframes, GSAP (GreenSock Animation Platform) cho các chuyển động mượt mà (mở thư, con cú bay), Canvas Confetti (pháo giấy).
* **Backend:** Python (FastAPI hoặc Flask) cung cấp RESTful API.
* **Cơ sở dữ liệu (Database):** SQLite (cho quy mô nhỏ/cá nhân) hoặc PostgreSQL / MongoDB.

---

## 2. Kiến Trúc Tổng Thể Hệ Thống

```text
+-------------------------------------------------------------------+
|                        CLIENT (BROWSER)                           |
|  +-----------------------+     +-------------------------------+  |
|  |   Giao diện (HTML/CSS)|     |  Thị giác máy tính (Webcam)   |  |
|  |   & Hiệu ứng (GSAP)   |<--->|  MediaPipe Hands (JS)         |  |
|  +-----------------------+     +-------------------------------+  |
+--------------|----------------------------------|-----------------+
               | REST API (JSON / HTTPS)          | (Xử lý cục bộ)
               v                                  v
+-------------------------------------------------------------------+
|                        BACKEND (PYTHON)                           |
|  +-------------------------------------------------------------+  |
|  |               FastAPI / Flask Web Server                    |  |
|  |  - API Xác thực thông tin cá nhân (Fuzzy/Partial Matching)  |  |
|  |  - API Lưu trữ & Truy xuất điều ước                         |  |
|  +-------------------------------------------------------------+  |
+---------------------------------|---------------------------------+
                                  | ORM (SQLAlchemy)
                                  v
+-------------------------------------------------------------------+
|                     DATABASE (SQLite/PostgreSQL)                  |
|  - Bảng Users (Thông tin định danh người nhận)                    |
|  - Bảng Wishes (Lưu trữ nội dung điều ước & thời gian gửi)        |
+-------------------------------------------------------------------+
```

---

## 3. Cấu Trúc Thư Mục Dự Án

```text
birthday-interactive-web/
├── frontend/                   # Môi trường Node.js quản lý giao diện
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html              # Trang 1: Trang khởi tạo (Xác thực)
│   ├── celebration.html        # Trang 2: Trang chúc mừng sinh nhật
│   ├── admin.html              # Trang phụ: Dành cho bạn xem lại điều ước
│   └── src/
│       ├── assets/
│       │   ├── images/         # Ảnh kỷ niệm, hình ảnh lá thư, con cú trắng
│       │   └── audio/          # Nhạc nền sinh nhật, tiếng cú kêu, tiếng mở thư
│       ├── css/
│       │   ├── main.css        # Style chung
│       │   ├── form.css        # Style trang khởi tạo & hiệu ứng nhắc nhở
│       │   └── letter.css      # Style 3D lá thư, thiệp, giấy kẻ ngang, con cú
│       └── js/
│           ├── api.js          # Module gọi API tới Python Backend
│           ├── auth.js         # Logic kiểm tra form và xử lý thông báo lỗi từng trường
│           ├── handTracking.js # Tích hợp MediaPipe nhận diện cử chỉ mở bàn tay
│           └── animation.js    # Điều khiển GSAP: mở thư, 3 vật phẩm trồi lên, cú bay
│
└── backend/                    # Môi trường Python xử lý logic & DB
    ├── requirements.txt        # fastapi, uvicorn, sqlalchemy, pydantic...
    ├── main.py                 # Entry point khởi chạy server
    ├── database.py             # Kết nối cơ sở dữ liệu
    ├── models.py               # Định nghĩa cấu trúc bảng (User, Wish)
    ├── schemas.py              # Validate dữ liệu đầu vào/ra (Pydantic)
    └── crud.py                 # Các hàm truy vấn và logic so khớp thông tin
```

---

## 4. Thiết Kế Cơ Sở Dữ Liệu (Database Schema)

### Bảng `users` (Lưu thông tin người được chúc mừng)
| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER | Primary Key | ID tự tăng |
| `full_name` | VARCHAR(100) | Not Null | Họ và tên đầy đủ |
| `birth_date` | VARCHAR(20) | Not Null | Ngày tháng năm sinh (VD: `15/08/2002`) |
| `university` | VARCHAR(100) | Not Null | Trường đại học đang theo học |
| `province` | VARCHAR(100) | Not Null | Tỉnh quê quán |

### Bảng `wishes` (Lưu trữ điều ước người dùng gửi)
| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER | Primary Key | ID tự tăng |
| `user_id` | INTEGER | Foreign Key | Liên kết với `users.id` |
| `wish_content` | TEXT | Not Null | Nội dung điều ước người dùng nhập |
| `created_at` | DATETIME | Default Now | Thời gian gửi điều ước |

---

## 5. Chi Tiết Luồng Hoạt Động & Thiết Kế Tính Năng

### Giai Đoạn 1: Trang Khởi Tạo (`index.html`)
1. **Giao diện:** Một biểu mẫu (Form) tinh tế gồm 4 trường thông tin: *Họ tên, Ngày sinh, Biệt danh, Từ khóa bí mật*.
2. **Luồng xử lý Backend (`POST /api/verify`):**
   * Nhận dữ liệu JSON từ Frontend.
   * Truy vấn bản ghi người dùng mục tiêu từ Database.
   * So sánh từng trường (chuẩn hóa chữ thường, xóa khoảng trắng thừa trước khi so sánh).
   * **Đếm số lượng trường không khớp (`mismatch_count`):**
     * `mismatch_count == 0`: Trả về `status: "success"`, kèm theo `token` hoặc `user_id` để lưu vào `sessionStorage` và chuyển hướng sang `celebration.html`.
     * `mismatch_count == 1` hoặc `2`: Trả về `status: "partial_match"`, kèm theo danh sách tên các trường bị sai (VD: `["nickname"]`) và gợi ý (hint) tương ứng.
     * `mismatch_count > 2`: Trả về `status: "failed"` (Thông báo nhập sai quá nhiều thông tin).
3. **Phản hồi Frontend:**
   * Nếu nhận được `partial_match`, JS sẽ duyệt qua danh sách trường sai, thêm class `.input-error` (viền đỏ, hiệu ứng rung nhẹ `shake`), hiển thị tooltip nhắc nhở ngay bên dưới ô nhập liệu đó để người dùng sửa lại.

---

### Giai Đoạn 2: Trang Chúc Mừng (`celebration.html`)

#### 2.1. Bố cục & Hiệu ứng mở đầu
* Nền trời đêm hoặc pastel ấm áp với hiệu ứng pháo giấy (Confetti) hoặc bóng bay bay nhẹ nhàng.
* Dòng chữ **"Happy Birthday"** nổi bật ở phía trên với hiệu ứng phát sáng (Neon/Glow) hoặc chữ viết tay chạy nét.
* **Trung tâm màn hình:** Một phong bì thư 3D được thiết kế nổi bật (có hiệu ứng nhịp đập nhẹ `pulse` và ánh sáng hào quang xung quanh để thu hút sự chú ý).
* Một khung nhỏ ở góc màn hình hiển thị tín hiệu Camera (có thể làm mờ/tạo khung nghệ thuật) kèm hướng dẫn: *"Hãy đưa bàn tay lên trước camera và xòe rộng để mở thư"*.

#### 2.2. Cơ chế Thị giác máy tính (Mở thư bằng cử chỉ tay)
* Sử dụng thư viện **MediaPipe Hands** trên trình duyệt để lấy tọa độ 21 điểm khớp (landmarks) của bàn tay.
* **Logic nhận diện cử chỉ "Mở thư":**
  * **Cách 1 (Xòe bàn tay - Open Palm):** Tính khoảng cách từ cổ tay (điểm `0`) đến đầu các ngón tay (điểm `4, 8, 12, 16, 20`). Khi tất cả các ngón tay đều duỗi thẳng (khoảng cách vượt ngưỡng) và giữ trong `1.5 giây` -> Kích hoạt sự kiện mở thư.
  * **Cách 2 (Cử chỉ chụm và mở - Pinch to Open):** Người dùng chụm ngón cái (`4`) và ngón trỏ (`8`), sau đó bung rộng ra -> Tương ứng với góc mở của nắp phong bì thư.
* *Lưu ý dự phòng (Fallback):* Nên có một nút bấm nhỏ kín đáo phòng trường hợp thiết bị người dùng không có webcam hoặc không cấp quyền camera.

#### 2.3. Hiệu ứng 3 vật phẩm nhô lên từ lá thư
Khi sự kiện mở thư được kích hoạt:
1. Nắp phong bì bật mở (xoay 180 độ theo trục X bằng CSS 3D Transform).
2. Từ bên trong phong bì, **3 vật phẩm** đồng loạt trồi lên và xòe ra theo hình quạt (hoặc xếp thành 3 cột tương tác được):
   * **Vật phẩm 1 - Tấm ảnh kỷ niệm:** Khung ảnh Polaroid chứa bức ảnh đẹp nhất của hai người, có thể bấm vào để phóng to xem chi tiết.
   * **Vật phẩm 2 - Tấm thiệp chúc mừng:** Tấm thiệp trang trí đẹp mắt chứa lời chúc dài mà bạn đã chuẩn bị sẵn.
   * **Vật phẩm 3 - Tấm giấy kẻ ngang (Viết điều ước):** Một tờ giấy notebook có dòng kẻ ngang chân thực, tích hợp thẻ `<textarea>` cho phép người dùng gõ trực tiếp điều ước của mình và một nút **"Gửi điều ước"** ở góc dưới tờ giấy.

---

### Giai Đoạn 3: Hiệu Ứng Cú Trắng Đưa Thư & Lưu Trữ

1. **Khi người dùng nhập điều ước và bấm "Gửi":**
   * Frontend gọi API `POST /api/wishes` gửi nội dung điều ước lên Backend Python.
   * Backend lưu nội dung vào bảng `wishes` trong Database và trả về phản hồi `200 OK`.
2. **Chuỗi hoạt ảnh (Animation Sequence bằng GSAP):**
   * **Bước 1:** Nội dung điều ước trên tờ giấy kẻ ngang được chốt lại (chuyển thành dạng chữ viết tay chỉ đọc `readonly` hoặc hiệu ứng đóng dấu "Đã niêm phong").
   * **Bước 2:** Một bản sao thu nhỏ của tờ giấy điều ước gấp lại thành một bức thư nhỏ nằm gọn phía trên trang web.
   * **Bước 3:** Một chú **cú màu trắng** (hình ảnh SVG hoặc Sprite Sheet vỗ cánh) bay từ góc trên bên trái màn hình lướt xuống vị trí bức thư nhỏ.
   * **Bước 4:** Con cú dùng chân quắp lấy bức thư nhỏ và bay vút lên góc trên bên phải rồi biến mất khỏi màn hình, để lại hiệu ứng lấp lánh (sparkles).
3. **Trạng thái sau khi gửi:**
   * Trên màn hình chính của người dùng, **cả 3 tính năng (Tấm ảnh, Tấm thiệp, Tấm giấy kẻ ngang)** vẫn hiển thị đầy đủ để người dùng tiếp tục ngắm nhìn, đọc lại thiệp hoặc xem lại điều ước mình vừa viết (lúc này nút gửi có thể đổi thành trạng thái *"Điều ước đã được gửi đi"* hoặc cho phép gửi thêm điều ước khác).

---

## 6. Đặc Tả API (Backend Python - FastAPI)

### 1. Xác thực thông tin người dùng
* **Endpoint:** `POST /api/verify`
* **Request Body:**
  ```json
  {
    "full_name": "Nguyễn Văn A",
    "birth_date": "20/10/2000",
    "nickname": "Bé Mỡ",
    "secret_word": "Đà Lạt"
  }
  ```
* **Response (Trường hợp sai 1-2 trường):**
  ```json
  {
    "status": "partial_match",
    "message": "Gần đúng rồi! Hãy kiểm tra lại các trường được đánh dấu nhé.",
    "errors": {
      "nickname": "Biệt danh này chưa chính xác lắm, thử nhớ lại xem!",
      "secret_word": "Gợi ý: Nơi chúng ta đi du lịch lần đầu."
    }
  }
  ```
* **Response (Trường hợp khớp 100%):**
  ```json
  {
    "status": "success",
    "user_id": 1,
    "redirect_url": "/celebration.html"
  }
  ```

### 2. Lưu điều ước
* **Endpoint:** `POST /api/wishes`
* **Request Body:**
  ```json
  {
    "user_id": 1,
    "wish_content": "Chúc tuổi mới thật nhiều sức khỏe và luôn vui vẻ bên nhau!"
  }
  ```
* **Response:**
  ```json
  {
    "status": "saved",
    "wish_id": 101,
    "timestamp": "2026-12-12T07:00:00Z"
  }
  ```

### 3. Xem danh sách điều ước (Dành cho Admin/Bạn)
* **Endpoint:** `GET /api/admin/wishes?secret_key=YOUR_ADMIN_KEY`
* **Response:** Trả về toàn bộ danh sách các điều ước đã được lưu kèm thời gian gửi để bạn theo dõi.