import os
import re
import unicodedata
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import delete, func, select, update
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
    ("Echipament", "Aparatura si dispozitive de laborator"),
    ("Articol", "Articole stiintifice, lucrari, rapoarte"),
    ("Carte", "Carti si capitole de carte"),
    ("Set de date", "Seturi de date folosite in cercetare"),
    ("Software", "Programe, biblioteci, licente"),
    ("Spatiu", "Laboratoare, sali, spatii de lucru"),
    ("Consumabil", "Materiale si reactivi"),
)

ROOT_CATEGORIES = ("Medicina", "Calculatoare", "Informatica", "Biologie", "Chimie", "Fizica")
SUBCATEGORIES = (
    ("Informatica", "Inteligenta artificiala"),
    ("Informatica", "Retele"),
    ("Biologie", "Microbiologie"),
)

CATEGORY_RENAMES = (
    ("Medicină", "Medicina", None),
    ("Informatică", "Informatica", None),
    ("Fizică", "Fizica", None),
    ("Inteligență artificială", "Inteligenta artificiala", "Informatica"),
    ("Rețele", "Retele", "Informatica"),
)
RESOURCE_TYPE_RENAMES = (("Spațiu", "Spatiu"),)
LEGACY_TYPE_DESCRIPTIONS = {
    "Aparatură și dispozitive de laborator": "Aparatura si dispozitive de laborator",
    "Articole științifice, lucrări, rapoarte": "Articole stiintifice, lucrari, rapoarte",
    "Cărți și capitole de carte": "Carti si capitole de carte",
    "Seturi de date folosite în cercetare": "Seturi de date folosite in cercetare",
    "Programe, biblioteci, licențe": "Programe, biblioteci, licente",
    "Laboratoare, săli, spații de lucru": "Laboratoare, sali, spatii de lucru",
    "Materiale și reactivi": "Materiale si reactivi",
}
LEGACY_BOOKING_NOTE = "Rezervare demonstrativă generată de seed."
SEED_BOOKING_NOTE = "Rezervare demonstrativa generata de seed."
LEGACY_DEMO_TAGS = ("informatică", "analiză", "documentație", "statistică")
LEGACY_CLIENT_ROLE = "cititor"
LEGACY_CLIENT_EMAIL = "reader.demo@example.com"
CLIENT_DEMO_EMAIL = "client.demo@example.com"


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
    category_id: int | None = None


DEMO_RESOURCES = (
    SeedResource(
        name="Microscop optic de laborator",
        description="Microscop pentru observatii si analize uzuale in laboratorul de biologie.",
        type_name="Echipament",
        category_name="Biologie",
        status="disponibil",
        location="Laboratorul de biologie",
        identifier="DEMO-EQ-001",
        acquired_days_ago=420,
        tags=("biologie", "microscopie", "laborator"),
        attributes=(("Marire maxima", "1000x"), ("Iluminare", "LED")),
        attachment=("Fisa tehnica", "https://example.org/"),
    ),
    SeedResource(
        name="Set de date pentru biodiversitate",
        description="Date demonstrative pentru exercitii de cautare si analiza ecologica.",
        type_name="Set de date",
        category_name="Biologie",
        status="disponibil",
        location="Arhiva echipei",
        identifier="DEMO-DATA-001",
        acquired_days_ago=90,
        tags=("ecologie", "biodiversitate", "date"),
        attributes=(("Format", "CSV"), ("Licenta", "CC BY 4.0")),
    ),
    SeedResource(
        name="Statie de lucru pentru analiza",
        description="Statie de lucru partajata pentru procesarea datelor de cercetare.",
        type_name="Echipament",
        category_name="Informatica",
        status="in_utilizare",
        location="Laboratorul de informatica",
        identifier="DEMO-EQ-002",
        acquired_days_ago=180,
        tags=("informatica", "analiza", "hardware"),
        attributes=(("Memorie", "32 GB"), ("Sistem de operare", "Linux")),
    ),
    SeedResource(
        name="Manual de protocoale experimentale",
        description="Referinta pentru organizarea si documentarea protocoalelor de laborator.",
        type_name="Carte",
        category_name="Chimie",
        status="disponibil",
        location="Biblioteca laboratorului",
        identifier="DEMO-BOOK-001",
        acquired_days_ago=730,
        tags=("protocoale", "chimie", "documentatie"),
        attributes=(("Format", "Tiparit"), ("Limba", "Romana")),
    ),
    SeedResource(
        name="Pachet pentru analiza statistica",
        description="Instrument software folosit pentru prelucrarea rezultatelor experimentale.",
        type_name="Software",
        category_name="Informatica",
        status="mentenanta",
        location="Serverul echipei",
        identifier="DEMO-SW-001",
        acquired_days_ago=60,
        tags=("software", "statistica", "analiza"),
        attributes=(("Tip licenta", "Echipa"), ("Platforma", "Multi-platforma")),
    ),
)

RESOURCE_VARIANTS = (
    ("Echipament de cercetare", "Echipament", "disponibil", ("instrument", "laborator"),
     (("Stare", "Operational"),)),
    ("Set de date pentru analiza", "Set de date", "disponibil", ("date", "analiza"),
     (("Format", "CSV"),)),
    ("Articol de referinta", "Articol", "disponibil", ("articol", "referinta"),
     (("Acces", "Open access"),)),
    ("Pachet software de analiza", "Software", "mentenanta", ("software", "analiza"),
     (("Platforma", "Multi-platforma"),)),
    ("Carte de specialitate", "Carte", "disponibil", ("carte", "biblioteca"),
     (("Format", "Tiparit"),)),
    ("Spatiu de lucru colaborativ", "Spatiu", "disponibil", ("spatiu", "colaborare"),
     (("Capacitate", "6 persoane"),)),
    ("Material consumabil", "Consumabil", "disponibil", ("consumabil", "laborator"),
     (("Unitate", "set"),)),
)


def _ascii_text(value: str) -> str:
    return unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")


def _category_demo_resource(category: Category, resource_index: int) -> SeedResource:
    label, type_name, status, tags, attributes = RESOURCE_VARIANTS[
        (category.id + resource_index - 2) % len(RESOURCE_VARIANTS)
    ]
    category_label = _ascii_text(category.name)
    slug = re.sub(r"[^A-Za-z0-9]+", "-", category_label).strip("-").upper()
    return SeedResource(
        name=f"{category_label} - {label}",
        description=f"Resursa demonstrativa pentru cercetare in categoria {category_label}.",
        type_name=type_name,
        category_name=category.name,
        status=status,
        location=f"Zona de cercetare - {category_label}",
        identifier=f"DEMO-CAT-{category.id:03d}-{resource_index:02d}",
        acquired_days_ago=30 + category.id * 5 + resource_index,
        tags=("demo", slug.lower(), *tags),
        attributes=(*attributes, ("Categorie", category_label)),
        category_id=category.id,
    )


def _rename_category(db: Session, old_name: str, new_name: str, parent_name: str | None) -> None:
    if parent_name is None:
        parent_filter = Category.parent_id.is_(None)
    else:
        parent_id = db.scalar(
            select(Category.id).where(Category.name == parent_name, Category.parent_id.is_(None))
        )
        if parent_id is None:
            return
        parent_filter = Category.parent_id == parent_id

    old = db.scalar(select(Category).where(Category.name == old_name, parent_filter))
    if old is None:
        return
    existing = db.scalar(select(Category).where(Category.name == new_name, parent_filter))
    if existing is None:
        old.name = new_name
        return

    db.execute(update(Resource).where(Resource.category_id == old.id).values(category_id=existing.id))
    db.execute(update(Category).where(Category.parent_id == old.id).values(parent_id=existing.id))
    db.delete(old)


def _rename_resource_type(db: Session, old_name: str, new_name: str) -> None:
    old = db.scalar(select(ResourceType).where(ResourceType.name == old_name))
    if old is None:
        return
    existing = db.scalar(select(ResourceType).where(ResourceType.name == new_name))
    if existing is None:
        old.name = new_name
        return

    db.execute(update(Resource).where(Resource.type_id == old.id).values(type_id=existing.id))
    db.delete(old)


def seed_catalog(db: Session) -> None:
    db.execute(update(User).where(User.role == LEGACY_CLIENT_ROLE).values(role="client"))
    legacy_client = db.scalar(select(User).where(func.lower(User.email) == LEGACY_CLIENT_EMAIL))
    client_account = db.scalar(select(User.id).where(func.lower(User.email) == CLIENT_DEMO_EMAIL))
    if legacy_client is not None and client_account is None:
        legacy_client.email = CLIENT_DEMO_EMAIL
        if legacy_client.name == "Cititor demo":
            legacy_client.name = "Client demo"
    db.flush()

    for old_name, new_name, parent_name in CATEGORY_RENAMES:
        _rename_category(db, old_name, new_name, parent_name)
        db.flush()
    for old_name, new_name in RESOURCE_TYPE_RENAMES:
        _rename_resource_type(db, old_name, new_name)
    db.flush()

    for name, description in RESOURCE_TYPES:
        resource_type = db.scalar(select(ResourceType).where(ResourceType.name == name))
        if resource_type is None:
            db.add(ResourceType(name=name, description=description))
        elif resource_type.description in LEGACY_TYPE_DESCRIPTIONS:
            resource_type.description = LEGACY_TYPE_DESCRIPTIONS[resource_type.description]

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
    resource_type = db.scalar(select(ResourceType).where(ResourceType.name == data.type_name))
    category = db.get(Category, data.category_id) if data.category_id is not None else db.scalar(
        select(Category).where(Category.name == data.category_name)
    )
    if resource_type is None or category is None:
        raise ValueError(f"Missing catalog entry for seeded resource {data.identifier}.")

    if existing is None:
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
    else:
        resource = existing
        resource.name = data.name
        resource.description = data.description
        resource.type_id = resource_type.id
        resource.category_id = category.id
        resource.status = data.status
        resource.location = data.location
        resource.owner_id = owner.id
        resource.updated_by = editor.id

    db.flush()

    db.execute(delete(ResourceTag).where(ResourceTag.resource_id == resource.id))
    db.execute(delete(ResourceAttribute).where(ResourceAttribute.resource_id == resource.id))
    db.execute(delete(ResourceAttachment).where(ResourceAttachment.resource_id == resource.id))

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
    client_email: str,
    client_password: str,
) -> int:
    seed_catalog(db)
    admin = _seed_user(db, "Administrator demo", admin_email, "admin", admin_password)
    editor = _seed_user(db, "Editor demo", editor_email, "editor", editor_password)
    client = _seed_user(db, "Client demo", client_email, "client", client_password)

    resources = {
        item.identifier: _seed_resource(db, item, client, editor)
        for item in DEMO_RESOURCES
    }
    for category in db.scalars(select(Category).order_by(Category.id)).all():
        count = db.scalar(
            select(func.count()).select_from(Resource).where(Resource.category_id == category.id)
        )
        for resource_index in range(1, 6):
            if count >= 5:
                break
            data = _category_demo_resource(category, resource_index)
            existing = db.scalar(select(Resource).where(Resource.identifier == data.identifier))
            if existing is not None and existing.category_id == category.id:
                continue
            resources[data.identifier] = _seed_resource(db, data, client, editor)
            count = db.scalar(
                select(func.count()).select_from(Resource).where(Resource.category_id == category.id)
            )

    for tag in db.scalars(select(Tag).where(Tag.name.in_(LEGACY_DEMO_TAGS))).all():
        if db.scalar(select(ResourceTag.resource_id).where(ResourceTag.tag_id == tag.id).limit(1)) is None:
            db.delete(tag)

    db.execute(
        update(Booking)
        .where(Booking.notes == LEGACY_BOOKING_NOTE)
        .values(notes=SEED_BOOKING_NOTE)
    )
    booking = db.scalar(select(Booking).where(Booking.notes == SEED_BOOKING_NOTE))
    if booking is None:
        booking_day = date.today() + timedelta(days=2)
        booking = Booking(
            resource_id=resources["DEMO-EQ-002"].id,
            user_id=client.id,
            start_at=datetime.combine(booking_day, time(9), tzinfo=timezone.utc),
            end_at=datetime.combine(booking_day, time(12), tzinfo=timezone.utc),
            status="confirmed",
            notes=SEED_BOOKING_NOTE,
        )
        db.add(booking)
    return db.scalar(
        select(func.count()).select_from(Resource).where(Resource.identifier.like("DEMO-%"))
    )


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
        "client": os.getenv("SEED_CLIENT_EMAIL", CLIENT_DEMO_EMAIL),
    }
    client_password = os.getenv("SEED_CLIENT_PASSWORD") or os.getenv("SEED_READER_PASSWORD")
    if not client_password:
        client_password = _required_password("SEED_CLIENT_PASSWORD")
    with SessionLocal.begin() as db:
        resource_count = seed_demo_data(
            db,
            admin_email=emails["admin"],
            admin_password=os.getenv("SEED_ADMIN_PASSWORD") or settings.admin_password or _required_password(
                "SEED_ADMIN_PASSWORD or ADMIN_PASSWORD"
            ),
            editor_email=emails["editor"],
            editor_password=_required_password("SEED_EDITOR_PASSWORD"),
            client_email=emails["client"],
            client_password=client_password,
        )

    print("Seed complete. Non-demo user and resource records were preserved.")
    print(f"Admin:  {emails['admin'].strip().lower()}")
    print(f"Editor: {emails['editor'].strip().lower()}")
    print(f"Client: {emails['client'].strip().lower()}")
    print(f"Demo resources: {resource_count}; category minimum: 5.")


if __name__ == "__main__":
    main()
