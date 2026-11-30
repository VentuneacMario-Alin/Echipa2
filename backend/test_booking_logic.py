import os
import unittest
from datetime import datetime, timedelta, timezone

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_rrm.db")

from fastapi.testclient import TestClient  # noqa: E402

from backend.database import Base, SessionLocal, engine  # noqa: E402
from backend.main import app  # noqa: E402
from backend.models import Booking, Resource, ResourceType, User  # noqa: E402
from backend.security import create_access_token, hash_password  # noqa: E402


class BookingLogicTests(unittest.TestCase):
    def setUp(self):
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)

    def test_booking_model_exists_and_has_required_fields(self):
        self.assertEqual(Booking.__tablename__, "bookings")
        self.assertTrue(hasattr(Booking, "resource_id"))
        self.assertTrue(hasattr(Booking, "user_id"))
        self.assertTrue(hasattr(Booking, "start_at"))
        self.assertTrue(hasattr(Booking, "end_at"))
        self.assertTrue(hasattr(Booking, "status"))

    def test_sqlite_schema_can_be_created(self):
        Base.metadata.create_all(bind=engine)
        self.assertTrue(True)

    def test_booking_endpoint_allows_non_overlapping_windows_and_blocks_overlap(self):
        with SessionLocal() as db:
            user = User(
                name="Alice",
                email="alice-booking@example.com",
                password_hash=hash_password("secret123"),
                role="cititor",
            )
            db.add(user)
            db.commit()
            db.refresh(user)

            resource_type = ResourceType(name="Echipament", description="Test")
            db.add(resource_type)
            db.commit()
            db.refresh(resource_type)

            resource = Resource(
                name="Laptop test",
                description="Resource used in integration smoke test",
                type_id=resource_type.id,
                status="disponibil",
            )
            db.add(resource)
            db.commit()
            db.refresh(resource)
            token = create_access_token(str(user.id))

        client = TestClient(app)
        first_start = datetime.now(timezone.utc) + timedelta(hours=1)
        first_end = first_start + timedelta(hours=2)
        response = client.post(
            f"/resources/{resource.id}/bookings",
            json={
                "start_at": first_start.isoformat(),
                "end_at": first_end.isoformat(),
                "notes": "Demo booking",
            },
            cookies={"access_token": token},
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["status"], "confirmed")

        with SessionLocal() as db:
            updated = db.get(Resource, resource.id)
            self.assertEqual(updated.status, "disponibil")

        overlap_response = client.post(
            f"/resources/{resource.id}/bookings",
            json={
                "start_at": (first_start + timedelta(minutes=30)).isoformat(),
                "end_at": (first_end - timedelta(minutes=30)).isoformat(),
                "notes": "Overlap",
            },
            cookies={"access_token": token},
        )
        self.assertEqual(overlap_response.status_code, 409)
        self.assertIn("already exists", overlap_response.json()["detail"].lower())

        separate_response = client.post(
            f"/resources/{resource.id}/bookings",
            json={
                "start_at": (first_end + timedelta(minutes=30)).isoformat(),
                "end_at": (first_end + timedelta(hours=1)).isoformat(),
                "notes": "Separate interval",
            },
            cookies={"access_token": token},
        )
        self.assertEqual(separate_response.status_code, 201)
        with SessionLocal() as db:
            updated = db.get(Resource, resource.id)
            self.assertEqual(updated.status, "disponibil")

            updated.status = "mentenanta"
            db.commit()

        cancel_response = client.patch(
            f"/resources/bookings/{response.json()['id']}/cancel",
            cookies={"access_token": token},
        )
        self.assertEqual(cancel_response.status_code, 200)

        with SessionLocal() as db:
            updated = db.get(Resource, resource.id)
            self.assertEqual(updated.status, "mentenanta")


if __name__ == "__main__":
    unittest.main()
