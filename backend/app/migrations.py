from sqlalchemy import inspect, text

from app.database import Base, engine
from app.models import alert, noise_reading, sensor, user  # noqa: F401


def migrate() -> None:
    with engine.begin() as connection:
        connection.execute(text(
            "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)"
        ))
        applied = set(connection.scalars(text("SELECT version FROM schema_migrations")))
        if 1 not in applied:
            Base.metadata.create_all(bind=connection)
            connection.execute(text("INSERT INTO schema_migrations (version) VALUES (1)"))
        if 2 not in applied:
            columns = {column["name"] for column in inspect(connection).get_columns("users")}
            if "role" not in columns:
                # Preserve the permissions of pre-existing accounts.
                connection.execute(text(
                    "ALTER TABLE users ADD COLUMN role VARCHAR(16) NOT NULL DEFAULT 'viewer'"
                ))
                connection.execute(text("UPDATE users SET role = 'operator'"))
            connection.execute(text("INSERT INTO schema_migrations (version) VALUES (2)"))


if __name__ == "__main__":
    migrate()
