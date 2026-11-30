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
from backend.seed import DEMO_RESOURCES, seed_demo_data  # noqa: E402
from backend.security import verify_password  # noqa: E402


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
            "reader_email": "reader.demo@example.com",
            "reader_password": "reader-pass-123",
        }

        with SessionLocal.begin() as db:
            seed_demo_data(db, **credentials)

        with SessionLocal() as db:
            original_hashes = {
                user.email: user.password_hash
                for user in db.scalars(select(User)).all()
            }
            self.assertEqual(db.scalar(select(func.count()).select_from(User)), 3)
            self.assertEqual(db.scalar(select(func.count()).select_from(Resource)), len(DEMO_RESOURCES))
            self.assertGreater(db.scalar(select(func.count()).select_from(Category)), 0)
            self.assertGreater(db.scalar(select(func.count()).select_from(ResourceType)), 0)
            self.assertGreater(db.scalar(select(func.count()).select_from(Tag)), 0)
            self.assertGreater(db.scalar(select(func.count()).select_from(ResourceTag)), 0)
            self.assertGreater(db.scalar(select(func.count()).select_from(ResourceAttribute)), 0)
            self.assertEqual(db.scalar(select(func.count()).select_from(ResourceAttachment)), 1)
            self.assertEqual(db.scalar(select(func.count()).select_from(Booking)), 1)
            self.assertEqual(
                {user.role for user in db.scalars(select(User)).all()},
                {"admin", "editor", "cititor"},
            )
            for role in ("admin", "editor", "reader"):
                self.assertTrue(
                    verify_password(credentials[f"{role}_password"], original_hashes[credentials[f"{role}_email"]])
                )

        with SessionLocal.begin() as db:
            seed_demo_data(db, **credentials)

        with SessionLocal() as db:
            self.assertEqual(db.scalar(select(func.count()).select_from(User)), 3)
            self.assertEqual(db.scalar(select(func.count()).select_from(Resource)), len(DEMO_RESOURCES))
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
