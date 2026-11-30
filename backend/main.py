from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from . import models
from .database import Base, SessionLocal, engine
from .security import hash_password
from .config import settings
from .models import User
from .routers.auth_router import router as auth_router
from .routers.resources_router import router as resources_router
from .routers.users_router import router as users_router
from .seed import seed_catalog


def ensure_admin(db, email: str | None, password: str | None) -> None:
    """Creeaza administratorul initial daca ADMIN_EMAIL/ADMIN_PASSWORD sunt configurate."""
    if not email or not password:
        return
    email = email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)) is None:
        db.add(User(name="Administrator", email=email, password_hash=hash_password(password), role="admin"))
        db.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_catalog(db)
        db.commit()
        ensure_admin(db, settings.admin_email, settings.admin_password)
    yield


app = FastAPI(
    title="Research Resource Manager API",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count"],
)
app.include_router(auth_router, prefix="/auth")
app.include_router(users_router, prefix="/users")
app.include_router(resources_router)


@app.get("/health", tags=["System"])
def health() -> dict[str, str]:
    return {"status": "ok"}


app.mount(
    "/",
    StaticFiles(directory=Path(__file__).resolve().parent.parent / "frontend", html=True),
    name="frontend",
)