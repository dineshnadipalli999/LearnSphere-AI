import psycopg
from psycopg import sql
from sqlalchemy.engine import make_url

from app import models
from app.database import Base, DATABASE_URL, engine


def create_database_if_missing() -> None:
    url = make_url(DATABASE_URL)
    if url.get_backend_name() != "postgresql":
        return
    if not url.database:
        raise ValueError("DATABASE_URL must include a PostgreSQL database name.")

    connection_options = {
        "dbname": "postgres",
        "host": url.host or "localhost",
        "port": url.port or 5432,
        "user": url.username,
        "password": url.password,
    }
    with psycopg.connect(**connection_options, autocommit=True) as connection:
        exists = connection.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s",
            (url.database,),
        ).fetchone()
        if not exists:
            connection.execute(
                sql.SQL("CREATE DATABASE {}").format(sql.Identifier(url.database))
            )
            print(f"Created PostgreSQL database: {url.database}")
        else:
            print(f"PostgreSQL database already exists: {url.database}")


def main() -> None:
    create_database_if_missing()
    Base.metadata.create_all(bind=engine)
    print("Database tables are ready.")


if __name__ == "__main__":
    main()
