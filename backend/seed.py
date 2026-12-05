from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.auth import hash_password
from app.database import Base, SessionLocal, engine
from app.models import (
    Claim,
    ImpactLog,
    Listing,
    ListingCategory,
    ListingStatus,
    ListingUnit,
    User,
    UserRole,
)
from app.services.impact import compute_impact, estimate_kg


PASSWORD = "password123"
CHECKLIST = {
    "temperature_held": True,
    "sealed_packaging": True,
    "allergens_labeled": True,
}


def _upsert_user(db, *, email, name, role, org_name, address, lat, lng, verified, capacity=40):
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email)
        db.add(user)
    user.name = name
    user.role = role
    user.org_name = org_name
    user.address = address
    user.lat = lat
    user.lng = lng
    user.verified = verified
    user.password_hash = hash_password(PASSWORD)
    user.daily_capacity_kg = capacity
    user.accepted_categories = [category.value for category in ListingCategory]
    return user


def _upsert_listing(db, donor, *, title, category, quantity, unit, address, lat, lng,
                    prepared_at, best_before, pickup_start, pickup_end, status):
    listing = db.scalar(
        select(Listing).where(Listing.donor_id == donor.id, Listing.title == title)
    )
    if listing is None:
        listing = Listing(donor_id=donor.id, title=title)
        db.add(listing)
    listing.category = category
    listing.quantity = quantity
    listing.unit = unit
    listing.estimated_kg = estimate_kg(quantity, unit)
    listing.prepared_at = prepared_at
    listing.best_before = best_before
    listing.pickup_start = pickup_start
    listing.pickup_end = pickup_end
    listing.lat = lat
    listing.lng = lng
    listing.address = address
    listing.status = status
    listing.safety_checklist = CHECKLIST.copy()
    return listing


def seed():
    Base.metadata.create_all(bind=engine)
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        admin = _upsert_user(
            db,
            email="admin@surplusmatcher.np",
            name="Surplus Matcher Admin",
            role=UserRole.ADMIN,
            org_name="Surplus Matcher",
            address="Lazimpat, Kathmandu",
            lat=27.7230,
            lng=85.3230,
            verified=True,
        )
        donors = [
            _upsert_user(
                db,
                email="donor1@surplusmatcher.np",
                name="Yak & Yeti Banquet Kitchen",
                role=UserRole.DONOR,
                org_name="Yak & Yeti Banquet Kitchen",
                address="Durbar Marg, Kathmandu",
                lat=27.7120,
                lng=85.3180,
                verified=True,
            ),
            _upsert_user(
                db,
                email="donor2@surplusmatcher.np",
                name="Roadhouse Artisan Bakery",
                role=UserRole.DONOR,
                org_name="Roadhouse Artisan Bakery",
                address="Jhamsikhel, Lalitpur",
                lat=27.6760,
                lng=85.3150,
                verified=True,
            ),
            _upsert_user(
                db,
                email="donor3@surplusmatcher.np",
                name="Boudha Organic Mart",
                role=UserRole.DONOR,
                org_name="Boudha Organic Mart",
                address="Boudha, Kathmandu",
                lat=27.7210,
                lng=85.3620,
                verified=True,
            ),
        ]
        receivers = [
            _upsert_user(
                db,
                email="receiver1@surplusmatcher.np",
                name="Patan Community Kitchen",
                role=UserRole.RECEIVER,
                org_name="Patan Community Kitchen",
                address="Patan, Lalitpur",
                lat=27.6760,
                lng=85.3250,
                verified=True,
                capacity=100,
            ),
            _upsert_user(
                db,
                email="receiver2@surplusmatcher.np",
                name="Bal Mandir Children's Shelter",
                role=UserRole.RECEIVER,
                org_name="Bal Mandir Children's Shelter",
                address="Naxal, Kathmandu",
                lat=27.7160,
                lng=85.3320,
                verified=True,
                capacity=60,
            ),
            _upsert_user(
                db,
                email="receiver3@surplusmatcher.np",
                name="Kirtipur Youth Relief",
                role=UserRole.RECEIVER,
                org_name="Kirtipur Youth Relief",
                address="Kirtipur, Kathmandu",
                lat=27.6780,
                lng=85.2770,
                verified=False,
                capacity=25,
            ),
        ]
        db.flush()

        fresh_window_start = now - timedelta(minutes=10)
        active_specs = [
            (donors[0], "Urgent banquet rice and curry", ListingCategory.PREPARED_MEAL, 35, ListingUnit.PORTIONS, donors[0].address, donors[0].lat, donors[0].lng, 35, 55),
            (donors[0], "Fresh seasonal oranges", ListingCategory.FRESH_PRODUCE, 12, ListingUnit.KG, donors[0].address, donors[0].lat, donors[0].lng, 240, 240),
            (donors[1], "Same-day sourdough loaves", ListingCategory.BAKERY, 18, ListingUnit.LOAVES, donors[1].address, donors[1].lat, donors[1].lng, 300, 300),
            (donors[1], "Chilled yogurt tubs", ListingCategory.DAIRY, 8, ListingUnit.KG, donors[1].address, donors[1].lat, donors[1].lng, 180, 180),
            (donors[2], "Organic spinach bundles", ListingCategory.FRESH_PRODUCE, 10, ListingUnit.KG, donors[2].address, donors[2].lat, donors[2].lng, 360, 360),
            (donors[2], "Sealed lentil meal packs", ListingCategory.PACKAGED, 20, ListingUnit.PORTIONS, donors[2].address, donors[2].lat, donors[2].lng, 480, 480),
            (donors[0], "Vegetable pulao trays", ListingCategory.PREPARED_MEAL, 4, ListingUnit.TRAYS, donors[0].address, donors[0].lat, donors[0].lng, 180, 180),
        ]
        for index, (donor, title, category, quantity, unit, address, lat, lng, best_before_min, pickup_end_min) in enumerate(active_specs):
            _upsert_listing(
                db,
                donor,
                title=title,
                category=category,
                quantity=quantity,
                unit=unit,
                address=address,
                lat=lat,
                lng=lng,
                prepared_at=now - timedelta(minutes=30 + index * 10),
                best_before=now + timedelta(minutes=best_before_min),
                pickup_start=fresh_window_start,
                pickup_end=now + timedelta(minutes=pickup_end_min),
                status=ListingStatus.AVAILABLE,
            )

        expired = _upsert_listing(
            db,
            donors[2],
            title="Expired demo produce box",
            category=ListingCategory.FRESH_PRODUCE,
            quantity=5,
            unit=ListingUnit.KG,
            address=donors[2].address,
            lat=donors[2].lat,
            lng=donors[2].lng,
            prepared_at=now - timedelta(days=2),
            best_before=now - timedelta(hours=2),
            pickup_start=now - timedelta(days=1),
            pickup_end=now - timedelta(hours=1),
            status=ListingStatus.EXPIRED,
        )
        historical_specs = [
            (donors[0], receivers[0], "Historical rescue: banquet meal trays", ListingCategory.PREPARED_MEAL, 5, ListingUnit.TRAYS, 12.0),
            (donors[1], receivers[1], "Historical rescue: bakery loaves", ListingCategory.BAKERY, 16, ListingUnit.LOAVES, 8.0),
        ]
        for index, (donor, receiver, title, category, quantity, unit, confirmed_kg) in enumerate(historical_specs):
            listing = _upsert_listing(
                db,
                donor,
                title=title,
                category=category,
                quantity=quantity,
                unit=unit,
                address=donor.address,
                lat=donor.lat,
                lng=donor.lng,
                prepared_at=now - timedelta(days=3 + index),
                best_before=now - timedelta(days=2 + index),
                pickup_start=now - timedelta(days=2 + index),
                pickup_end=now - timedelta(days=1 + index),
                status=ListingStatus.PICKED_UP,
            )
            db.flush()
            claim = db.scalar(select(Claim).where(Claim.listing_id == listing.id))
            if claim is None:
                claim = Claim(
                    listing_id=listing.id,
                    receiver_id=receiver.id,
                    quantity_claimed=quantity,
                    confirmed_kg=confirmed_kg,
                    status="picked_up",
                    pickup_code=f"{1000 + index}",
                    disclaimer_accepted=True,
                    needs_volunteer=False,
                    created_at=now - timedelta(days=1 + index, hours=2),
                    picked_up_at=now - timedelta(days=1 + index),
                )
                db.add(claim)
                db.flush()
            else:
                claim.receiver_id = receiver.id
                claim.confirmed_kg = confirmed_kg
                claim.status = "picked_up"
                claim.disclaimer_accepted = True
            impact_log = db.scalar(select(ImpactLog).where(ImpactLog.claim_id == claim.id))
            if impact_log is None:
                estimates = compute_impact(confirmed_kg)
                db.add(
                    ImpactLog(
                        listing_id=listing.id,
                        claim_id=claim.id,
                        **estimates,
                        created_at=claim.picked_up_at or now,
                    )
                )

        for receiver in receivers:
            receiver.total_claims = 1 if receiver in receivers[:2] else 0
            receiver.completed_pickups = 1 if receiver in receivers[:2] else 0
        db.commit()
        print(
            f"Seed complete: {db.query(User).count()} users, "
            f"{db.query(Listing).count()} listings, "
            f"{db.query(Claim).count()} claims, {db.query(ImpactLog).count()} impact logs."
        )


if __name__ == "__main__":
    seed()
