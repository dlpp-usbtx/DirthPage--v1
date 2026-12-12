"""Định nghĩa cấu trúc các bảng: users, wishes."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Thông tin định danh của người được chúc mừng."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    birth_date: Mapped[str] = mapped_column(String(20), nullable=False)
    university: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    province: Mapped[str] = mapped_column(String(100), nullable=False, default="")

    # Hai trường xác thực bổ sung (theo luồng Form 4 trường của Giai đoạn 1)
    nickname: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    secret_word: Mapped[str] = mapped_column(String(100), nullable=False, default="")

    # Gợi ý riêng cho từng trường khi người dùng nhập gần đúng
    nickname_hint: Mapped[str | None] = mapped_column(String(255), nullable=True)
    secret_word_hint: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Nội dung cá nhân hoá hiển thị ở trang chúc mừng
    photo_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    photo_caption: Mapped[str | None] = mapped_column(String(255), nullable=True)
    card_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    card_signature: Mapped[str | None] = mapped_column(String(100), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    wishes: Mapped[list["Wish"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        order_by="Wish.created_at",
    )

    @property
    def display_name(self) -> str:
        """Tên hiển thị: ưu tiên biệt danh, sau đó tới họ tên."""
        return self.nickname or self.full_name


class Wish(Base):
    """Điều ước người dùng gửi sau khi mở thư."""

    __tablename__ = "wishes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    wish_content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, index=True
    )

    user: Mapped[User] = relationship(back_populates="wishes")
