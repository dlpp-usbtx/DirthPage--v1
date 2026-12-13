"""Entry point: FastAPI server cho ứng dụng chúc mừng sinh nhật tương tác."""

import hmac
import mimetypes
import os
import re
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

load_dotenv(Path(__file__).resolve().parent / ".env")

from database import Base, SessionLocal, engine, get_db  # noqa: E402
from models import User  # noqa: E402
from schemas import (  # noqa: E402
    AdminWishesResponse,
    AdminWishItem,
    MeResponse,
    VerifyRequest,
    VerifyResponse,
    WishCreate,
    WishCreated,
)
import crud  # noqa: E402

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIST = Path(os.getenv("FRONTEND_DIST", BASE_DIR.parent / "frontend" / "dist"))
ADMIN_SECRET_KEY = os.getenv("ADMIN_SECRET_KEY", "doi-mat-khau-nay")
PHOTO_ALLOWED_DIR = os.getenv("PHOTO_ALLOWED_DIR")
LOCAL_PHOTO_URL = "/api/me/photo"
WINDOWS_ABSOLUTE_PATH = re.compile(r"^(?:[A-Za-z]:[\\/]|\\\\)")

DEMO_USER = {
    "full_name": "Nguyễn Văn A",
    "birth_date": "20/10/2000",
    "university": "Trường Đại học Bách khoa, ĐHQG-HCM",
    "province": "Thành phố Hồ Chí Minh",
    "photo_url": "/src/assets/images/photo-01.svg",
    "nickname": "Bé Mỡ",
    "secret_word": "Đà Lạt",
    "nickname_hint": "Biệt danh này chưa chính xác lắm, thử nhớ lại xem!",
    "secret_word_hint": "Gợi ý: Nơi chúng ta đi du lịch lần đầu.",
    "photo_caption": "Lần đầu mình cùng nhau đi Đà Lạt",
    "card_message": (
        "Gửi cậu — người vừa bước thêm một tuổi mới!\n\n"
        "Cảm ơn cậu vì đã xuất hiện, vì những buổi chiều lang thang, "
        "những ly trà sữa ít đá nhiều trân châu và cả những lần cãi nhau "
        "rồi lại làm lành trong 5 phút.\n\n"
        "Chúc cậu tuổi mới thật nhiều sức khoẻ, luôn giữ được nụ cười "
        "mà mình thích nhất, và đừng quên rằng luôn có một người ở đây "
        "sẵn sàng đi cùng cậu qua mọi mùa.\n\n"
        "Happy birthday, nhé!"
    ),
    "card_signature": "— Người gửi món quà này",
}


def seed_demo_user() -> None:
    """Thêm người nhận mẫu nếu database còn trống."""
    db: Session = SessionLocal()
    try:
        if db.query(User).count() == 0:
            db.add(User(**DEMO_USER))
            db.commit()
    finally:
        db.close()


app = FastAPI(
    title="Birthday Interactive API",
    description="API xác thực thông tin người nhận và lưu trữ điều ước.",
    version="1.0.0",
)

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Access-Token"],
)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)
    if os.getenv("AUTO_SEED", "1") == "1":
        seed_demo_user()


# ---------------------------------------------------------------------------
# Chống dò thông tin cơ bản (in-memory rate limit)
# ---------------------------------------------------------------------------

_attempts: dict[str, deque[float]] = defaultdict(deque)
_WINDOW_SECONDS = 60
_MAX_ATTEMPTS = 15


def _check_rate_limit(request: Request) -> None:
    client = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _attempts[client]
    while bucket and now - bucket[0] > _WINDOW_SECONDS:
        bucket.popleft()
    if len(bucket) >= _MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Bạn thử hơi nhanh rồi! Chờ một phút rồi thử lại nhé.",
        )
    bucket.append(now)


# ---------------------------------------------------------------------------
# Xác thực token
# ---------------------------------------------------------------------------


def get_current_user_id(
    authorization: Annotated[str | None, Header()] = None,
    x_access_token: Annotated[str | None, Header()] = None,
) -> int:
    token = x_access_token
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    user_id = crud.read_access_token(token)
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên mở quà không hợp lệ hoặc đã hết hạn. Hãy xác thực lại nhé.",
        )
    return user_id


# ---------------------------------------------------------------------------
# API endpoints
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def is_local_photo_path(photo_url: str | None) -> bool:
    if not photo_url:
        return False
    if WINDOWS_ABSOLUTE_PATH.match(photo_url):
        return True
    if not PHOTO_ALLOWED_DIR or not os.path.isabs(photo_url):
        return False
    try:
        Path(photo_url).resolve().relative_to(Path(PHOTO_ALLOWED_DIR).expanduser().resolve())
        return True
    except ValueError:
        return False


def resolve_local_photo_path(photo_url: str) -> Path:
    if not PHOTO_ALLOWED_DIR:
        raise HTTPException(
            status_code=503,
            detail="Chưa cấu hình PHOTO_ALLOWED_DIR trong backend/.env.",
        )

    allowed_dir = Path(PHOTO_ALLOWED_DIR).expanduser().resolve()
    if not allowed_dir.is_dir():
        raise HTTPException(status_code=500, detail="PHOTO_ALLOWED_DIR không phải thư mục tồn tại.")

    path = Path(photo_url).expanduser()
    if not path.is_absolute():
        raise HTTPException(
            status_code=404,
            detail="Đường dẫn ảnh không tồn tại trên máy đang chạy backend.",
        )

    try:
        resolved_path = path.resolve(strict=True)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail="Không tìm thấy file ảnh trên backend.") from error

    try:
        resolved_path.relative_to(allowed_dir)
    except ValueError as error:
        raise HTTPException(
            status_code=403,
            detail="Ảnh nằm ngoài thư mục PHOTO_ALLOWED_DIR được cho phép.",
        ) from error

    if not resolved_path.is_file():
        raise HTTPException(status_code=404, detail="Đường dẫn ảnh không trỏ tới file.")

    media_type, _ = mimetypes.guess_type(str(resolved_path))
    if not media_type or not media_type.startswith("image/") or media_type == "image/svg+xml":
        raise HTTPException(status_code=415, detail="Định dạng ảnh này không được hỗ trợ.")
    return resolved_path


@app.post("/api/verify", response_model=VerifyResponse)
def verify(payload: VerifyRequest, request: Request, db: Session = Depends(get_db)) -> VerifyResponse:
    _check_rate_limit(request)
    result = crud.verify_identity(db, payload.model_dump())
    return VerifyResponse(**result)


@app.get("/api/me", response_model=MeResponse)
def me(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)) -> MeResponse:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy người nhận.")
    return MeResponse(
        user_id=user.id,
        display_name=user.display_name,
        full_name=user.full_name,
        photo_url=LOCAL_PHOTO_URL if is_local_photo_path(user.photo_url) else user.photo_url,
        photo_caption=user.photo_caption,
        card_message=user.card_message,
        card_signature=user.card_signature,
    )


@app.get("/api/me/photo")
def me_photo(
    user_id: int = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> FileResponse:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy người nhận.")
    if not is_local_photo_path(user.photo_url):
        raise HTTPException(status_code=404, detail="Người nhận chưa có ảnh lưu trên backend.")

    photo_path = resolve_local_photo_path(user.photo_url)
    media_type, _ = mimetypes.guess_type(str(photo_path))
    return FileResponse(
        photo_path,
        media_type=media_type,
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.post("/api/wishes", response_model=WishCreated, status_code=status.HTTP_200_OK)
def create_wish(
    payload: WishCreate,
    user_id: int = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> WishCreated:
    if payload.user_id is not None and payload.user_id != user_id:
        raise HTTPException(status_code=403, detail="Không thể gửi điều ước cho người khác.")
    wish = crud.create_wish(db, user_id=user_id, content=payload.wish_content)
    return WishCreated(wish_id=wish.id, timestamp=wish.created_at)


@app.get("/api/admin/wishes", response_model=AdminWishesResponse)
def admin_wishes(
    secret_key: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
) -> AdminWishesResponse:
    # So sánh constant-time để tránh lộ thông tin qua thời gian phản hồi
    if not hmac.compare_digest(secret_key, ADMIN_SECRET_KEY):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Mã quản trị không đúng.")

    rows = crud.list_wishes(db)
    items = [
        AdminWishItem(
            id=wish.id,
            user_id=wish.user_id,
            full_name=user.full_name,
            nickname=user.nickname,
            wish_content=wish.wish_content,
            created_at=wish.created_at,
        )
        for wish, user in rows
    ]
    return AdminWishesResponse(total=len(items), wishes=items)


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"status": "error", "message": exc.detail},
    )


# ---------------------------------------------------------------------------
# Phục vụ bản build frontend (tuỳ chọn): backend + SPA trên cùng một cổng
# ---------------------------------------------------------------------------
if (FRONTEND_DIST / "index.html").exists():
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
        reload=os.getenv("RELOAD", "1") == "1",
    )
