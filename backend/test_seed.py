import os
import unittest

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_rrm.db")

from sqlalchemy import func, select  # noqa: E402

from backend.database import Base, SessionLocal, engine  # noqa: E402
from backend.models import (  # noqa: E402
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
from backend.seed import seed_demo_data  # noqa: E402
from backend.security import hash_password, verify_password  # noqa: E402


class SeedTests(unittest.TestCase):
    def setUp(self):
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)

    def test_seed_creates_related_demo_data_and_is_idempotent(self):
        credentials = {
            "admin_email": "admin.demo@example.com",
            "admin_password": "admin-pass-123",
            "editor_email": "editor.demo@example.com",
            "editor_password": "editor-pass-123",
            "client_email": "client.demo@example.com",
            "client_password": "client-pass-123",
        }

        with SessionLocal.begin() as db:
            db.add(
                User(
                    name="Cititor demo",
                    email="reader.demo@example.com",
                    password_hash=hash_password(credentials["client_password"]),
                    role="cititor",
                )
            )
            legacy_root = Category(name="Informatică")
            biology = Category(name="Biologie")
            sport = Category(name="Sport")
            equipment = ResourceType(name="Echipament", description="Aparatură și dispozitive de laborator")
            space = ResourceType(name="Spațiu", description="Laboratoare, săli, spații de lucru")
            db.add_all((legacy_root, biology, sport, equipment, space))
            db.flush()

            legacy_child = Category(name="Inteligență artificială", parent_id=legacy_root.id)
            db.add(legacy_child)
            db.flush()
            old_demo = Resource(
                name="Microscop cu descriere",
                type_id=equipment.id,
                category_id=biology.id,
                identifier="DEMO-EQ-001",
                status="disponibil",
            )
            preserved = Resource(
                name="Resursa utilizatorului",
                type_id=space.id,
                category_id=legacy_child.id,
                identifier="USER-KEEP-001",
                status="disponibil",
            )
            db.add_all((old_demo, preserved))
            db.flush()
            old_tags = (Tag(name="informatică"), Tag(name="analiză"))
            db.add_all(old_tags)
            db.flush()
            db.add_all(ResourceTag(resource_id=old_demo.id, tag_id=tag.id) for tag in old_tags)
            db.add(ResourceAttribute(resource_id=old_demo.id, attr_key="Mărire maximă", attr_value="1000x"))
            db.add(
                ResourceAttachment(
                    resource_id=old_demo.id,
                    kind="link",
                    title="Fișă tehnică",
                    url="https://example.org/legacy",
                )
            )

        with SessionLocal.begin() as db:
            seed_demo_data(db, **credentials)

        with SessionLocal() as db:
            original_hashes = {
                user.email: user.password_hash
                for user in db.scalars(select(User)).all()
            }
            self.assertEqual(db.scalar(select(func.count()).select_from(User)), 3)
            categories = db.scalars(select(Category)).all()
            self.assertEqual(len(categories), 10)
            expected_resources = len(categories) * 5
            self.assertEqual(db.scalar(select(func.count()).select_from(Resource)), expected_resources)
            for category in categories:
                count = db.scalar(
                    select(func.count()).select_from(Resource).where(Resource.category_id == category.id)
                )
                self.assertGreaterEqual(count, 5, category.name)
                self.assertTrue(category.name.isascii(), category.name)
            resource_types = db.scalars(select(ResourceType)).all()
            self.assertTrue(all(item.name.isascii() for item in resource_types))
            self.assertTrue(all((item.description or "").isascii() for item in resource_types))
            self.assertGreater(db.scalar(select(func.count()).select_from(Tag)), 0)
            self.assertGreater(db.scalar(select(func.count()).select_from(ResourceTag)), 0)
            self.assertGreater(db.scalar(select(func.count()).select_from(ResourceAttribute)), 0)
            self.assertEqual(db.scalar(select(func.count()).select_from(ResourceAttachment)), 1)
            self.assertEqual(db.scalar(select(func.count()).select_from(Booking)), 1)
            self.assertEqual(
                {user.role for user in db.scalars(select(User)).all()},
                {"admin", "editor", "client"},
            )
            client = db.scalar(select(User).where(User.email == "client.demo@example.com"))
            self.assertEqual(client.name, "Client demo")
            self.assertIsNone(db.scalar(select(User.id).where(User.email == "reader.demo@example.com")))
            seed_resources = db.scalars(
                select(Resource).where(Resource.identifier.like("DEMO-%"))
            ).all()
            self.assertEqual(len(seed_resources), expected_resources - 1)
            for resource in seed_resources:
                self.assertTrue(resource.name.isascii())
                self.assertTrue((resource.description or "").isascii())
                self.assertTrue((resource.location or "").isascii())
            self.assertEqual(
                db.scalar(select(Category.name).where(Category.name == "Inteligenta artificiala")),
                "Inteligenta artificiala",
            )
            self.assertEqual(
                db.scalar(select(ResourceType.name).where(ResourceType.name == "Spatiu")),
                "Spatiu",
            )
            preserved = db.scalar(select(Resource).where(Resource.identifier == "USER-KEEP-001"))
            self.assertEqual(preserved.name, "Resursa utilizatorului")
            self.assertEqual(db.get(Category, preserved.category_id).name, "Inteligenta artificiala")
            self.assertEqual(db.get(ResourceType, preserved.type_id).name, "Spatiu")
            self.assertIsNone(db.scalar(select(Tag.id).where(Tag.name.in_(("informatică", "analiză")))))
            self.assertTrue(all(item.name.isascii() for item in db.scalars(select(Tag)).all()))
            self.assertTrue(
                all(
                    item.attr_key.isascii() and item.attr_value.isascii()
                    for item in db.scalars(select(ResourceAttribute)).all()
                )
            )
            self.assertTrue(all(item.title.isascii() for item in db.scalars(select(ResourceAttachment)).all()))
            self.assertTrue(all((item.notes or "").isascii() for item in db.scalars(select(Booking)).all()))
            for role in ("admin", "editor", "client"):
                self.assertTrue(
                    verify_password(credentials[f"{role}_password"], original_hashes[credentials[f"{role}_email"]])
                )

        with SessionLocal.begin() as db:
            seed_demo_data(db, **credentials)

        with SessionLocal() as db:
            self.assertEqual(db.scalar(select(func.count()).select_from(User)), 3)
            self.assertEqual(db.scalar(select(func.count()).select_from(Resource)), expected_resources)
            self.assertEqual(db.scalar(select(func.count()).select_from(Booking)), 1)
            self.assertEqual(
                {
                    user.email: user.password_hash
                    for user in db.scalars(select(User)).all()
                },
                original_hashes,
            )


if __name__ == "__main__":
    unittest.main()
