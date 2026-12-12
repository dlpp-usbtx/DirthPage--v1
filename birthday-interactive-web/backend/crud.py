"""Các hàm truy vấn, so khớp thông tin và ký/kiểm tra token."""

import base64
import hashlib
import hmac
import json
import os
import re
import time
import unicodedata
from datetime import date, datetime, timezone
from difflib import SequenceMatcher
from typing import Any

from sqlalchemy.orm import Session

from models import User, Wish

# ---------------------------------------------------------------------------
# Chuẩn hoá & so khớp
# ---------------------------------------------------------------------------

FIELD_LABELS = {
    "full_name": "Họ và tên",
    "birth_date": "Ngày sinh",
    "nickname": "Biệt danh",
    "secret_word": "Từ khoá bí mật",
}

MATCH_THRESHOLD = 0.84

_DATE_FORMATS = ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y-%m-%d", "%d/%m/%y", "%d-%m-%y")

_PUNCTUATION_RE = re.compile(r"[^\w\s]", flags=re.UNICODE)
_SPACE_RE = re.compile(r"\s+")


def _strip_diacritics(text: str) -> str:
    """Bỏ dấu tiếng Việt để người dùng gõ không dấu vẫn khớp."""
    text = text.replace("đ", "d")
    decomposed = unicodedata.normalize("NFD", text)
    stripped = "".join(char for char in decomposed if not unicodedata.combining(char))
    return unicodedata.normalize("NFC", stripped)


def normalize_text(value: str | None) -> str:
    """Chuẩn hoá: NFC, chữ thường, bỏ dấu tiếng Việt, bỏ dấu câu, gộp khoảng trắng."""
    if not value:
        return ""
    text = _strip_diacritics(unicodedata.normalize("NFC", str(value)).lower())
    text = _PUNCTUATION_RE.sub(" ", text)
    return _SPACE_RE.sub(" ", text).strip()


def _squash(value: str | None) -> str:
    """Bản không khoảng trắng, dùng để bỏ qua lỗi gõ cách."""
    return normalize_text(value).replace(" ", "")


def similarity(a: str | None, b: str | None) -> float:
    left, right = normalize_text(a), normalize_text(b)
    if not left or not right:
        return 0.0
    if left == right:
        return 1.0
    # Tỉ lệ giống nhau cơ bản + ưu tiên trường hợp chỉ khác khoảng trắng
    ratio = SequenceMatcher(None, left, right).ratio()
    if _squash(left) == _squash(right):
        return max(ratio, 0.97)
    return ratio


def parse_birth_date(value: str | None) -> date | None:
    raw = (value or "").strip()
    if not raw:
        return None
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    # Thử tách các nhóm số và đoán dd/mm/yyyy
    digits = re.findall(r"\d+", raw)
    if len(digits) == 3:
        day, month, year = digits
        if len(year) == 4:
            try:
                return date(int(year), int(month), int(day))
            except ValueError:
                return None
        if len(year) == 2:
            try:
                return date(2000 + int(year), int(month), int(day))
            except ValueError:
                return None
    return None


def _birth_date_score(given: str | None, expected: str | None) -> float:
    given_date, expected_date = parse_birth_date(given), parse_birth_date(expected)
    if given_date and expected_date:
        return 1.0 if given_date == expected_date else 0.0
    return similarity(given, expected)


def _field_score(field: str, given: str, expected: str) -> float:
    if field == "birth_date":
        return _birth_date_score(given, expected)
    return similarity(given, expected)


def _hint_for(field: str, user: User) -> str:
    if field == "full_name":
        return "Họ và tên chưa khớp hoàn toàn — bạn chú ý dấu tiếng Việt và thứ tự các từ nhé."
    if field == "birth_date":
        return "Ngày sinh chưa đúng. Gợi ý định dạng: DD/MM/YYYY."
    if field == "nickname":
        return user.nickname_hint or "Biệt danh này chưa chính xác lắm, thử nhớ lại xem!"
    return user.secret_word_hint or "Từ khoá bí mật chưa đúng — hãy nghĩ về một kỷ niệm của hai người."


def _score_user(user: User, payload: dict[str, str]) -> tuple[float, dict[str, float]]:
    scores = {
        field: _field_score(field, payload.get(field, ""), getattr(user, field, ""))
        for field in FIELD_LABELS
    }
    return sum(scores.values()), scores


def verify_identity(db: Session, payload: dict[str, str]) -> dict[str, Any]:
    """So khớp 4 trường và trả về phản hồi theo đặc tả API."""
    users = db.query(User).all()
    if not users:
        return {
            "status": "failed",
            "message": "Chưa có dữ liệu người nhận. Hãy thêm người dùng vào cơ sở dữ liệu trước nhé.",
        }

    best_user: User | None = None
    best_total = -1.0
    best_scores: dict[str, float] = {}

    for user in users:
        total, scores = _score_user(user, payload)
        if total > best_total:
            best_user, best_total, best_scores = user, total, scores

    assert best_user is not None

    # Không đủ tín hiệu để xác định đúng người nhận
    if best_scores.get("full_name", 0) < 0.55 and best_total < 2.4:
        return {
            "status": "failed",
            "message": "Thông tin chưa khớp với người nhận nào. Bạn kiểm tra lại giúp mình nhé!",
        }

    mismatched = [field for field, score in best_scores.items() if score < MATCH_THRESHOLD]
    errors = {field: _hint_for(field, best_user) for field in mismatched}

    if not mismatched:
        return {
            "status": "success",
            "message": f"Chào {best_user.display_name}, món quà đang chờ bạn!",
            "user_id": best_user.id,
            "token": create_access_token(best_user.id),
            "redirect_url": "/celebration.html",
        }

    if len(mismatched) <= 2:
        return {
            "status": "partial_match",
            "message": "Gần đúng rồi! Hãy kiểm tra lại các trường được đánh dấu nhé.",
            "errors": errors,
        }

    return {
        "status": "failed",
        "message": "Có vẻ bạn nhập sai quá nhiều thông tin. Hít một hơi thật sâu và thử lại nhé!",
        "errors": errors,
    }


# ---------------------------------------------------------------------------
# Điều ước
# ---------------------------------------------------------------------------


def create_wish(db: Session, user_id: int, content: str) -> Wish:
    wish = Wish(user_id=user_id, wish_content=content.strip())
    db.add(wish)
    db.commit()
    db.refresh(wish)
    return wish


def list_wishes(db: Session) -> list[tuple[Wish, User]]:
    return (
        db.query(Wish, User)
        .join(User, User.id == Wish.user_id)
        .order_by(Wish.created_at.desc())
        .all()
    )


# ---------------------------------------------------------------------------
# Token (HMAC-SHA256, không cần thư viện ngoài)
# ---------------------------------------------------------------------------

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-please-change")
TOKEN_TTL_SECONDS = int(os.getenv("TOKEN_TTL_SECONDS", str(60 * 60 * 6)))


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(raw: str) -> bytes:
    padding = "=" * (-len(raw) % 4)
    return base64.urlsafe_b64decode(raw + padding)


def _sign(payload_b64: str) -> str:
    digest = hmac.new(SECRET_KEY.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256)
    return _b64encode(digest.digest())


def create_access_token(user_id: int, ttl_seconds: int | None = None) -> str:
    payload = {
        "uid": user_id,
        "exp": int(time.time()) + (ttl_seconds or TOKEN_TTL_SECONDS),
    }
    payload_b64 = _b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    return f"{payload_b64}.{_sign(payload_b64)}"


def read_access_token(token: str | None) -> int | None:
    if not token or token.count(".") != 1:
        return None
    payload_b64, signature = token.split(".", 1)
    if not hmac.compare_digest(_sign(payload_b64), signature):
        return None
    try:
        payload = json.loads(_b64decode(payload_b64))
    except (ValueError, json.JSONDecodeError):
        return None
    if not isinstance(payload, dict) or int(payload.get("exp", 0)) < int(time.time()):
        return None
    user_id = payload.get("uid")
    return int(user_id) if isinstance(user_id, int) else None


def utcnow() -> datetime:
    return datetime.now(timezone.utc)
