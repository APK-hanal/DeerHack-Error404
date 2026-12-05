from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import (
    Claim,
    ImpactLog,
    Listing,
    ListingStatus,
    User,
    UserRole,
    utc_now,
)
from app.schemas import ClaimRead
from app.services.audit import log_audit, notify_user
from app.services.impact import compute_impact

router = APIRouter(prefix="/api/claims", tags=["claims"])


class ConfirmPickupRequest(BaseModel):
    pickup_code: Annotated[str, Field(pattern=r"^\d{4}$")]
    confirmed_kg: float = Field(gt=0)


@router.get("/mine", response_model=list[ClaimRead])
def my_claims(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = select(Claim)
    if user.role == UserRole.ADMIN:
        pass
    elif user.role == UserRole.DONOR:
        query = query.join(Listing, Listing.id == Claim.listing_id).where(
            Listing.donor_id == user.id
        )
    else:
        query = query.where(Claim.receiver_id == user.id)
    return db.scalars(query.order_by(Claim.created_at.desc())).all()


@router.post("/{claim_id}/confirm-pickup", response_model=ClaimRead)
def confirm_pickup(
    claim_id: UUID,
    payload: ConfirmPickupRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    claim = db.get(Claim, claim_id)
    if claim is None:
        raise HTTPException(status_code=404, detail="Claim not found")
    listing = db.get(Listing, claim.listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Listing not found")
    if user.role != UserRole.ADMIN and listing.donor_id != user.id:
        raise HTTPException(status_code=403, detail="Only the listing donor can confirm pickup")
    if claim.pickup_code != payload.pickup_code:
        raise HTTPException(status_code=422, detail="Pickup code is incorrect")
    if claim.status != "pending":
        raise HTTPException(status_code=409, detail="Claim has already been completed or cancelled")

    updated = db.execute(
        update(Claim)
        .where(Claim.id == claim.id, Claim.status == "pending")
        .values(
            status="picked_up",
            confirmed_kg=payload.confirmed_kg,
            picked_up_at=utc_now(),
        )
        .execution_options(synchronize_session=False)
    )
    if updated.rowcount != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Claim has already been completed")

    picked_up_at = datetime.now(timezone.utc)
    claim.status = "picked_up"
    claim.confirmed_kg = payload.confirmed_kg
    claim.picked_up_at = picked_up_at
    listing.status = ListingStatus.PICKED_UP
    receiver = db.get(User, claim.receiver_id)
    if receiver is not None:
        receiver.completed_pickups += 1
    impact = compute_impact(payload.confirmed_kg)
    db.add(
        ImpactLog(
            listing_id=listing.id,
            claim_id=claim.id,
            kg_rescued=impact["kg_rescued"],
            meals_estimated=impact["meals_estimated"],
            co2e_estimated=impact["co2e_estimated"],
        )
    )
    notify_user(db, claim.receiver_id, f"Pickup of '{listing.title}' is complete.")
    notify_user(db, listing.donor_id, f"Pickup of '{listing.title}' has been confirmed.")
    db.flush()
    log_audit(db, "claim", claim.id, "pickup_confirmed", user.id, impact)
    db.commit()
    db.refresh(claim)
    return claim
