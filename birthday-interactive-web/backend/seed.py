"""Tiện ích thêm / chỉnh sửa người nhận trong database.

Ví dụ sử dụng (chạy trong thư mục backend, đã kích hoạt venv):

    python seed.py
    python seed.py --name "Trần Bảo Ngọc" --birth 15/08/2002 \
        --university "Trường Đại học Kinh tế TP.HCM" \
        --province "Tỉnh Đồng Nai" --photo https://.../anh.jpg \
        --card-message "Chúc cậu..." --add

    python seed.py --list
    python seed.py --edit 1 --university "Trường Đại học Kinh tế TP.HCM"
    python seed.py --reset      # xoá toàn bộ users + wishes rồi tạo lại mẫu
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

sys.path.insert(0, str(Path(__file__).resolve().parent))

from database import Base, SessionLocal, engine  # noqa: E402
from models import User, Wish  # noqa: E402

DEFAULTS = {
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
        "Cảm ơn cậu vì đã xuất hiện, vì những buổi chiều lang thang và cả "
        "những lần cãi nhau rồi lại làm lành trong 5 phút.\n\n"
        "Chúc cậu tuổi mới thật nhiều sức khoẻ và luôn giữ được nụ cười mà "
        "mình thích nhất. Happy birthday!"
    ),
    "card_signature": "— Người gửi món quà này",
}


def _print_users() -> None:
    db = SessionLocal()
    try:
        users = db.query(User).order_by(User.id).all()
        if not users:
            print("Database chưa có người nhận nào.")
            return
        for user in users:
            print(
                f"[{user.id}] {user.full_name} | {user.birth_date} | "
                f"quê quán: {user.province} | trường: {user.university} | "
                f"{len(user.wishes)} điều ước"
            )
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Quản lý người nhận cho web sinh nhật.")
    parser.add_argument("--list", action="store_true", help="Liệt kê người nhận hiện có")
    parser.add_argument("--reset", action="store_true", help="Xoá toàn bộ dữ liệu rồi tạo lại mẫu")
    parser.add_argument("--add", action="store_true", help="Thêm người nhận mới")
    parser.add_argument("--edit", type=int, metavar="ID", help="Cập nhật người nhận theo ID")
    parser.add_argument("--name", dest="full_name")
    parser.add_argument("--birth", dest="birth_date")
    parser.add_argument("--nickname")
    parser.add_argument("--secret", dest="secret_word")
    parser.add_argument("--university")
    parser.add_argument("--province")
    parser.add_argument("--photo", dest="photo_url")
    parser.add_argument("--photo-caption", dest="photo_caption")
    parser.add_argument("--card-message", dest="card_message")
    parser.add_argument("--card-signature", dest="card_signature")
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        if args.reset:
            db.query(Wish).delete()
            db.query(User).delete()
            db.commit()
            db.add(User(**DEFAULTS))
            db.commit()
            print("Đã reset database và tạo người nhận mẫu.")
            return

        if args.edit is not None:
            user = db.get(User, args.edit)
            if user is None:
                parser.error(f"Không tìm thấy người nhận có ID {args.edit}.")
            editable_fields = (
                "full_name",
                "birth_date",
                "nickname",
                "secret_word",
                "university",
                "province",
                "photo_url",
                "photo_caption",
                "card_message",
                "card_signature",
            )
            changes = {
                field: getattr(args, field)
                for field in editable_fields
                if getattr(args, field) is not None
            }
            if not changes:
                parser.error("Hãy cung cấp ít nhất một trường cần sửa.")
            for field, value in changes.items():
                setattr(user, field, value)
            db.commit()
            print(f"Đã cập nhật người nhận #{user.id}: {user.full_name}")
            return

        if args.list or not args.add:
            _print_users()
            return

        if not (args.full_name or args.nickname):
            parser.error("Cần ít nhất --name hoặc --nickname để thêm người nhận.")

        user = User(
            full_name=args.full_name or args.nickname or "Người nhận",
            birth_date=args.birth_date or DEFAULTS["birth_date"],
            nickname=args.nickname or "",
            secret_word=args.secret_word or "",
            university=args.university or DEFAULTS["university"],
            province=args.province or DEFAULTS["province"],
            nickname_hint=DEFAULTS["nickname_hint"],
            secret_word_hint=DEFAULTS["secret_word_hint"],
            photo_url=args.photo_url or DEFAULTS["photo_url"],
            photo_caption=args.photo_caption or DEFAULTS["photo_caption"],
            card_message=args.card_message or DEFAULTS["card_message"],
            card_signature=args.card_signature or DEFAULTS["card_signature"],
        )
        db.add(user)
        db.commit()
        print(f"Đã thêm người nhận #{user.id}: {user.full_name} ({user.nickname})")
    finally:
        db.close()


if __name__ == "__main__":
    main()
