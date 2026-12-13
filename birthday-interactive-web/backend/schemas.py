"""Validate dữ liệu đầu vào / đầu ra bằng Pydantic."""

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator


def _iso_utc(value: datetime) -> str:
    """Chuẩn hoá thời gian về ISO-8601 UTC (kết thúc bằng Z)."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


class VerifyRequest(BaseModel):
    """4 trường thông tin người dùng phải nhập để mở món quà."""

    full_name: str = Field(..., min_length=1, max_length=100, examples=["Nguyễn Văn A"])
    birth_date: str = Field(..., min_length=1, max_length=20, examples=["20/10/2000"])
    province: str = Field(
        ..., min_length=1, max_length=100, examples=["Thành phố Hồ Chí Minh"]
    )
    university: str = Field(
        ..., min_length=1, max_length=100, examples=["Trường Đại học Bách khoa, ĐHQG-HCM"]
    )

    @field_validator("full_name", "birth_date", "province", "university")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class VerifyResponse(BaseModel):
    status: Literal["success", "partial_match", "failed"]
    message: str
    errors: dict[str, str] | None = None
    user_id: int | None = None
    token: str | None = None
    redirect_url: str | None = None


class MeResponse(BaseModel):
    """Dữ liệu cá nhân hoá cho trang chúc mừng."""

    model_config = ConfigDict(from_attributes=True)

    user_id: int
    display_name: str
    full_name: str
    photo_url: str | None = None
    photo_caption: str | None = None
    card_message: str | None = None
    card_signature: str | None = None


class WishCreate(BaseModel):
    wish_content: str = Field(..., min_length=2, max_length=2000)
    # Giữ trường user_id để tương thích đặc tả; server luôn ưu tiên user trong token.
    user_id: int | None = None

    @field_validator("wish_content")
    @classmethod
    def clean_wish(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Điều ước quá ngắn, hãy viết thêm chút nữa nhé!")
        return cleaned


class WishCreated(BaseModel):
    status: Literal["saved"] = "saved"
    wish_id: int
    timestamp: datetime

    @field_serializer("timestamp", when_used="json")
    def _serialize_timestamp(self, value: datetime) -> Any:
        return _iso_utc(value)


class AdminWishItem(BaseModel):
    id: int
    user_id: int
    full_name: str
    nickname: str
    wish_content: str
    created_at: datetime

    @field_serializer("created_at", when_used="json")
    def _serialize_created_at(self, value: datetime) -> Any:
        return _iso_utc(value)


class AdminWishesResponse(BaseModel):
    total: int
    wishes: list[AdminWishItem]
