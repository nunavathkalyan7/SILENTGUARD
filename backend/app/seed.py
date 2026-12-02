import argparse
import secrets
from getpass import getpass

from sqlalchemy import select

from app.auth.hash import hash_password
from app.config import BACKEND_DIR
from app.database import SessionLocal, engine
from app.migrations import migrate
from app.models.sensor import Sensor
from app.models.user import User
from app.schemas.user import UserCreate


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a SilentGuard operator.")
    parser.add_argument("--email")
    parser.add_argument("--name")
    parser.add_argument("--demo", action="store_true", help="Seed the dedicated local demo database.")
    args = parser.parse_args()
    demo_email = "demo-operator@example.com"
    if args.demo:
        if engine.dialect.name != "sqlite" or engine.url.database.replace("\\", "/") != (BACKEND_DIR / "demo.db").as_posix():
            parser.error("Demo seeding requires the dedicated backend/demo.db database.")
        account = UserCreate(email=demo_email, name="Demo operator", password=secrets.token_urlsafe(18))
    elif args.email and args.name:
        account = UserCreate(email=args.email, name=args.name, password=getpass("Password: "))
    else:
        parser.error("Provide --email and --name, or use --demo.")

    migrate()
    with SessionLocal.begin() as db:
        if db.scalar(select(User.id).where(User.email == account.email)) is not None:
            if args.demo:
                print(f"Demo account {account.email} already exists.")
                return
            parser.exit(1, "An account with that email already exists.\n")
        db.add(User(name=account.name, email=account.email, password=hash_password(account.password), role="operator"))
        if args.demo:
            db.add(Sensor(name="Demo sensor", location="Demo inventory", latitude=0, longitude=0))
    print(f"Created {account.email}")
    if args.demo:
        print(f"Demo password: {account.password}")


if __name__ == "__main__":
    main()
