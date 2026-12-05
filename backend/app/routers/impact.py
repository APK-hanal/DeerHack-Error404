from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Claim, ImpactLog, Listing, User
from app.services.impact import IMPACT_ASSUMPTIONS

router = APIRouter(prefix="/api/impact", tags=["impact"])


@router.get("")
def impact_summary(db: Session = Depends(get_db)):
    totals = db.execute(
        select(
            func.coalesce(func.sum(ImpactLog.kg_rescued), 0.0),
            func.coalesce(func.sum(ImpactLog.meals_estimated), 0.0),
            func.coalesce(func.sum(ImpactLog.co2e_estimated), 0.0),
            func.count(ImpactLog.id),
        )
    ).one()
    organizations_served = db.scalar(
        select(func.count(func.distinct(Claim.receiver_id)))
        .join(ImpactLog, ImpactLog.claim_id == Claim.id)
    )
    recent_rows = db.execute(
        select(ImpactLog, Listing, Claim, User)
        .join(Listing, Listing.id == ImpactLog.listing_id)
        .join(Claim, Claim.id == ImpactLog.claim_id)
        .join(User, User.id == Claim.receiver_id)
        .order_by(ImpactLog.created_at.desc())
        .limit(10)
    ).all()
    recent_rescues = [
        {
            "id": impact.id,
            "listing_id": listing.id,
            "claim_id": claim.id,
            "title": listing.title,
            "receiver_id": receiver.id,
            "receiver_name": receiver.org_name or receiver.name,
            "kg_rescued": impact.kg_rescued,
            "meals_estimated": impact.meals_estimated,
            "co2e_estimated": impact.co2e_estimated,
            "created_at": impact.created_at,
        }
        for impact, listing, claim, receiver in recent_rows
    ]
    return {
        "total_kg_rescued": totals[0],
        "total_meals_estimated": totals[1],
        "total_co2e_avoided": totals[2],
        "organizations_served": organizations_served or 0,
        "total_rescues": totals[3],
        "recent_rescues": recent_rescues,
        "assumptions": IMPACT_ASSUMPTIONS,
    }
