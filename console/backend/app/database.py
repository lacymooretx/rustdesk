from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import settings

# ---------------------------------------------------------------------------
# PostgreSQL — async engine for the console database
# ---------------------------------------------------------------------------
# The database sits behind HAProxy, which drops connections after 12 idle hours.
# pre_ping replaces a dead pooled connection instead of failing the request (this
# broke the first login after a quiet spell); recycle retires them well before then.
async_engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
    pool_recycle=1800,
)
AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency — yields an async PostgreSQL session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
