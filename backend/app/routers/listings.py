import secrets
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.auth import get_optional_user, require_roles
from app.database import get_db
from app.models import Claim, Listing, ListingCategory, ListingStatus, User, UserRole, utc_now
from app.schemas import ListingCreate
from app.services.audit import log_audit, notify_user
from app.services.impact import estimate_kg
from app.services.matching import compute_match_score, haversine_km
from app.services.safety import evaluate_freshness, validate_listing_safety
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/listings", tags=["listings"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_listing(
    payload: ListingCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.DONOR, UserRole.ADMIN)),
):
    listing_data = payload.model_dump(exclude={"estimated_kg"})
    try:
        validate_listing_safety(listing_data)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    listing_data.pop("category")
    listing = Listing(
        **listing_data,
        donor_id=user.id,
        category=ListingCategory(payload.category),
        estimated_kg=estimate_kg(payload.quantity, payload.unit),
        status=ListingStatus.AVAILABLE,
    )
    db.add(listing)
    db.flush()
    log_audit(db, "listing", listing.id, "created", user.id, {"title": listing.title})
    db.commit()
    db.refresh(listing)
    return listing


@router.get("")
def list_listings(
    lat: float | None = None,
    lng: float | None = None,
    category: str | None = None,
    radius_km: float = Query(default=15.0, gt=0),
    include_expired: bool = False,
    mine: bool = False,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    if (lat is None) != (lng is None):
        raise HTTPException(status_code=422, detail="lat and lng must be provided together")
    if mine and user is None:
        raise HTTPException(status_code=401, detail="Authentication required")

    query = select(Listing)
    if category:
        query = query.where(Listing.category == category)
    if mine:
        query = query.where(Listing.donor_id == user.id)
    items = db.scalars(query).all()

    now = datetime.now(timezone.utc)
    results = []
    for listing in items:
        freshness = evaluate_freshness(listing, now)
        effective_status = freshness["effective_status"]
        if not include_expired and effective_status in ("expired", "picked_up", "cancelled"):
            continue
        if not mine and effective_status not in ("available", "claimed", "expired"):
            continue

        match = None
        origin_lat, origin_lng = lat, lng
        if origin_lat is None and user is not None and user.role == UserRole.RECEIVER:
            origin_lat, origin_lng = user.lat, user.lng
        if origin_lat is not None and origin_lng is not None:
            distance_km = haversine_km(origin_lat, origin_lng, listing.lat, listing.lng)
            if distance_km > radius_km:
                continue
            match = compute_match_score(
                distance_km=distance_km,
                radius_km=radius_km,
                minutes_remaining=freshness["minutes_remaining"],
                daily_capacity_kg=user.daily_capacity_kg if user and user.role == UserRole.RECEIVER else None,
                estimated_kg=listing.estimated_kg,
                accepted_categories=user.accepted_categories if user and user.role == UserRole.RECEIVER else None,
                category=listing.category.value,
                completed_pickups=user.completed_pickups if user and user.role == UserRole.RECEIVER else 0,
                total_claims=user.total_claims if user and user.role == UserRole.RECEIVER else 0,
            )

        results.append(
            {
                "id": listing.id,
                "donor_id": listing.donor_id,
                "title": listing.title,
                "category": listing.category.value,
                "quantity": listing.quantity,
                "unit": listing.unit.value,
                "estimated_kg": listing.estimated_kg,
                "prepared_at": listing.prepared_at,
                "best_before": listing.best_before,
                "pickup_start": listing.pickup_start,
                "pickup_end": listing.pickup_end,
                "lat": listing.lat,
                "lng": listing.lng,
                "address": listing.address,
                "status": listing.status.value,
                "photo_url": listing.photo_url,
                "safety_checklist": listing.safety_checklist,
                "created_at": listing.created_at,
                "updated_at": listing.updated_at,
                "match_score": match["total"] if match else 0.0,
                "match_breakdown": match["breakdown"] if match else {},
                "distance_km": match["distance_km"] if match else None,
                "effective_status": effective_status,
                "is_urgent": freshness["is_urgent"],
                "minutes_remaining": freshness["minutes_remaining"],
            }
        )

    results.sort(
        key=lambda item: (
            item["effective_status"] != "available",
            not item["is_urgent"],
            -item["match_score"],
        )
    )
    return results


class ClaimRequest(BaseModel):
    quantity_claimed: float = Field(gt=0)
    disclaimer_accepted: bool
    needs_volunteer: bool = False


@router.post("/{listing_id}/claim", status_code=status.HTTP_201_CREATED)
def claim_listing(
    listing_id: UUID,
    payload: ClaimRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.RECEIVER)),
):
    if not user.verified:
        raise HTTPException(status_code=403, detail="Receiver organization must be verified")
    if not payload.disclaimer_accepted:
        raise HTTPException(status_code=422, detail="Disclaimer acceptance is required")

    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found")
    freshness = evaluate_freshness(listing)
    if freshness["effective_status"] == "expired":
        db.execute(
            update(Listing)
            .where(Listing.id == listing_id, Listing.status == ListingStatus.AVAILABLE)
            .values(status=ListingStatus.EXPIRED, updated_at=utc_now())
        )
        db.commit()
        raise HTTPException(status_code=409, detail="Listing has expired")
    if payload.quantity_claimed > listing.quantity:
        raise HTTPException(status_code=422, detail="Claim quantity exceeds the listing quantity")

    result = db.execute(
        update(Listing)
        .where(Listing.id == listing_id, Listing.status == ListingStatus.AVAILABLE)
        .values(status=ListingStatus.CLAIMED, updated_at=utc_now())
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Listing is no longer available")

    claim = Claim(
        listing_id=listing.id,
        receiver_id=user.id,
        quantity_claimed=payload.quantity_claimed,
        disclaimer_accepted=True,
        needs_volunteer=payload.needs_volunteer,
        pickup_code=f"{secrets.randbelow(10000):04d}",
        status="pending",
    )
    db.add(claim)
    db.execute(
        update(User)
        .where(User.id == user.id)
        .values(total_claims=User.total_claims + 1)
        .execution_options(synchronize_session=False)
    )
    donor = db.get(User, listing.donor_id)
    notify_user(db, user.id, f"Your claim for '{listing.title}' is confirmed.")
    if donor is not None:
        notify_user(db, donor.id, f"'{listing.title}' has been claimed.")
    db.flush()
    log_audit(db, "claim", claim.id, "created", user.id, {"listing_id": str(listing.id)})
    db.commit()
    db.refresh(claim)
    return claim
