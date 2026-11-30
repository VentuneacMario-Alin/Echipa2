import os
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine
from .models import (
    Booking,
    Category,
    Resource,
    ResourceAttachment,
    ResourceAttribute,
    ResourceTag,
    ResourceType,
    Tag,
    User,
)
from .security import hash_password

RESOURCE_TYPES = (
    ("Echipament", "Aparatură și dispozitive de laborator"),
    ("Articol", "Articole științifice, lucrări, rapoarte"),
    ("Carte", "Cărți și capitole de carte"),
    ("Set de date", "Seturi de date folosite în cercetare"),
    ("Software", "Programe, biblioteci, licențe"),
    ("Spațiu", "Laboratoare, săli, spații de lucru"),
    ("Consumabil", "Materiale și reactivi"),
)

ROOT_CATEGORIES = ("Medicină", "Calculatoare", "Informatică", "Biologie", "Chimie", "Fizică")
SUBCATEGORIES = (
    ("Informatică", "Inteligență artificială"),
    ("Informatică", "Rețele"),
    ("Biologie", "Microbiologie"),
)

SEED_BOOKING_NOTE = "Rezervare demonstrativă generată de seed."


@dataclass(frozen=True)
class SeedResource:
    name: str
    description: str
    type_name: str
    category_name: str
    status: str
    location: str
    identifier: str
    acquired_days_ago: int
    tags: tuple[str, ...]
    attributes: tuple[tuple[str, str], ...]
    attachment: tuple[str, str] | None = None


DEMO_RESOURCES = (
    SeedResource(
        name="Microscop optic de laborator",
        description="Microscop pentru observații și analize uzuale în laboratorul de biologie.",
        type_name="Echipament",
        category_name="Biologie",
        status="disponibil",
        location="Laboratorul de biologie",
        identifier="DEMO-EQ-001",
        acquired_days_ago=420,
        tags=("biologie", "microscopie", "laborator"),
        attributes=(("Mărire maximă", "1000x"), ("Iluminare", "LED")),
        attachment=("Fișă tehnică", "https://example.org/"),
    ),
    SeedResource(
        name="Set de date pentru biodiversitate",
        description="Date demonstrative pentru exerciții de căutare și analiză ecologică.",
        type_name="Set de date",
        category_name="Biologie",
        status="disponibil",
        location="Arhiva echipei",
        identifier="DEMO-DATA-001",
        acquired_days_ago=90,
        tags=("ecologie", "biodiversitate", "date"),
        attributes=(("Format", "CSV"), ("Licență", "CC BY 4.0")),
    ),
    SeedResource(
        name="Stație de lucru pentru analiză",
        description="Stație de lucru partajată pentru procesarea datelor de cercetare.",
        type_name="Echipament",
        category_name="Informatică",
        status="in_utilizare",
        location="Laboratorul de informatică",
        identifier="DEMO-EQ-002",
        acquired_days_ago=180,
        tags=("informatică", "analiză", "hardware"),
        attributes=(("Memorie", "32 GB"), ("Sistem de operare", "Linux")),
    ),
    SeedResource(
        name="Manual de protocoale experimentale",
        description="Referință pentru organizarea și documentarea protocoalelor de laborator.",
        type_name="Carte",
        category_name="Chimie",
        status="disponibil",
        location="Biblioteca laboratorului",
        identifier="DEMO-BOOK-001",
        acquired_days_ago=730,
        tags=("protocoale", "chimie", "documentație"),
        attributes=(("Format", "Tipărit"), ("Limba", "Română")),
    ),
    SeedResource(
        name="Pachet pentru analiză statistică",
        description="Instrument software folosit pentru prelucrarea rezultatelor experimentale.",
        type_name="Software",
        category_name="Informatică",
        status="mentenanta",
        location="Serverul echipei",
        identifier="DEMO-SW-001",
        acquired_days_ago=60,
        tags=("software", "statistică", "analiză"),
        attributes=(("Tip licență", "Echipă"), ("Platformă", "Multi-platformă")),
    ),
)


def seed_catalog(db: Session) -> None:
    for name, description in RESOURCE_TYPES:
        if db.scalar(select(ResourceType.id).where(ResourceType.name == name)) is None:
            db.add(ResourceType(name=name, description=description))

    for name in ROOT_CATEGORIES:
        if db.scalar(
            select(Category.id).where(Category.name == name, Category.parent_id.is_(None))
        ) is None:
            db.add(Category(name=name))
    db.flush()

    for parent_name, name in SUBCATEGORIES:
        parent_id = db.scalar(
            select(Category.id).where(Category.name == parent_name, Category.parent_id.is_(None))
        )
        if parent_id is not None and db.scalar(
            select(Category.id).where(Category.name == name, Category.parent_id == parent_id)
        ) is None:
            db.add(Category(name=name, parent_id=parent_id))


def _seed_user(db: Session, name: str, email: str, role: str, password: str) -> User:
    normalized_email = email.strip().lower()
    existing = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if existing is not None:
        if existing.role != role:
            raise ValueError(f"{normalized_email} already exists with role {existing.role!r}, not {role!r}.")
        return existing
    if len(password) < 8 or len(password) > 128:
        raise ValueError(f"The seed password for {normalized_email} must contain 8 to 128 characters.")

    user = User(name=name, email=normalized_email, password_hash=hash_password(password), role=role)
    db.add(user)
    db.flush()
    return user


def _seed_resource(db: Session, data: SeedResource, owner: User, editor: User) -> Resource:
    existing = db.scalar(select(Resource).where(Resource.identifier == data.identifier))
    if existing is not None:
        return existing

    resource_type = db.scalar(select(ResourceType).where(ResourceType.name == data.type_name))
    category = db.scalar(
        select(Category).where(Category.name == data.category_name, Category.parent_id.is_(None))
    )
    if resource_type is None or category is None:
        raise ValueError(f"Missing catalog entry for seeded resource {data.identifier}.")

    resource = Resource(
        name=data.name,
        description=data.description,
        type_id=resource_type.id,
        category_id=category.id,
        status=data.status,
        location=data.location,
        identifier=data.identifier,
        acquired_on=date.today() - timedelta(days=data.acquired_days_ago),
        owner_id=owner.id,
        created_by=editor.id,
        updated_by=editor.id,
    )
    db.add(resource)
    db.flush()

    for tag_name in data.tags:
        normalized_tag = tag_name.strip().lower()
        tag = db.scalar(select(Tag).where(func.lower(Tag.name) == normalized_tag))
        if tag is None:
            tag = Tag(name=normalized_tag)
            db.add(tag)
            db.flush()
        db.add(ResourceTag(resource_id=resource.id, tag_id=tag.id))

    for key, value in data.attributes:
        db.add(ResourceAttribute(resource_id=resource.id, attr_key=key, attr_value=value))

    if data.attachment is not None:
        title, url = data.attachment
        db.add(
            ResourceAttachment(
                resource_id=resource.id,
                uploaded_by=editor.id,
                kind="link",
                title=title,
                url=url,
            )
        )
    return resource


def seed_demo_data(
    db: Session,
    *,
    admin_email: str,
    admin_password: str,
    editor_email: str,
    editor_password: str,
    reader_email: str,
    reader_password: str,
) -> None:
    seed_catalog(db)
    admin = _seed_user(db, "Administrator demo", admin_email, "admin", admin_password)
    editor = _seed_user(db, "Editor demo", editor_email, "editor", editor_password)
    reader = _seed_user(db, "Cititor demo", reader_email, "cititor", reader_password)

    resources = {
        item.identifier: _seed_resource(db, item, reader, editor)
        for item in DEMO_RESOURCES
    }

    booking = db.scalar(select(Booking).where(Booking.notes == SEED_BOOKING_NOTE))
    if booking is None:
        booking_day = date.today() + timedelta(days=2)
        booking = Booking(
            resource_id=resources["DEMO-EQ-002"].id,
            user_id=reader.id,
            start_at=datetime.combine(booking_day, time(9), tzinfo=timezone.utc),
            end_at=datetime.combine(booking_day, time(12), tzinfo=timezone.utc),
            status="confirmed",
            notes=SEED_BOOKING_NOTE,
        )
        db.add(booking)


def _required_password(name: str) -> str:
    password = os.getenv(name)
    if not password:
        raise SystemExit(f"Set the {name} environment variable before running the seed.")
    return password


def main() -> None:
    Base.metadata.create_all(bind=engine)
    emails = {
        "admin": os.getenv("SEED_ADMIN_EMAIL") or settings.admin_email or "admin.demo@example.com",
        "editor": os.getenv("SEED_EDITOR_EMAIL", "editor.demo@example.com"),
        "reader": os.getenv("SEED_READER_EMAIL", "reader.demo@example.com"),
    }
    with SessionLocal.begin() as db:
        seed_demo_data(
            db,
            admin_email=emails["admin"],
            admin_password=os.getenv("SEED_ADMIN_PASSWORD") or settings.admin_password or _required_password(
                "SEED_ADMIN_PASSWORD or ADMIN_PASSWORD"
            ),
            editor_email=emails["editor"],
            editor_password=_required_password("SEED_EDITOR_PASSWORD"),
            reader_email=emails["reader"],
            reader_password=_required_password("SEED_READER_PASSWORD"),
        )

    print("Seed complete. Existing users and resources were preserved.")
    print(f"Admin:  {emails['admin'].strip().lower()}")
    print(f"Editor: {emails['editor'].strip().lower()}")
    print(f"Reader: {emails['reader'].strip().lower()}")
    print(f"Resources: {len(DEMO_RESOURCES)}; demo booking created.")


if __name__ == "__main__":
    main()
