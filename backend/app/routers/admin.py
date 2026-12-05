from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.database import get_db
from app.models import AuditLog, User, UserRole
from app.schemas import AuditLogRead, UserRead
from app.services.audit import log_audit, notify_user

router = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(require_roles(UserRole.ADMIN))],
)


class VerificationRequest(BaseModel):
    verified: bool = True


@router.get("/pending-orgs", response_model=list[UserRead])
def pending_organizations(
    include_verified: bool = False,
    db: Session = Depends(get_db),
):
    query = select(User).where(User.role == UserRole.RECEIVER)
    if not include_verified:
        query = query.where(User.verified.is_(False))
    return db.scalars(query.order_by(User.created_at.asc())).all()


@router.post("/verify-org/{user_id}", response_model=UserRead)
def verify_organization(
    user_id: UUID,
    payload: VerificationRequest | None = None,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN)),
):
    target = db.get(User, user_id)
    if target is None or target.role != UserRole.RECEIVER:
        raise HTTPException(status_code=404, detail="Receiver organization not found")
    verified = payload.verified if payload is not None else True
    target.verified = verified
    action = "organization_verified" if verified else "organization_verification_revoked"
    log_audit(db, "user", target.id, action, actor.id, {"email": target.email})
    message = (
        "Your receiver organization has been verified."
        if verified
        else "Your receiver organization verification has been revoked."
    )
    notify_user(db, target.id, message)
    db.commit()
    db.refresh(target)
    return target


@router.get("/audit-logs", response_model=list[AuditLogRead])
def list_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    return db.scalars(
        select(AuditLog)
        .order_by(AuditLog.timestamp.desc())
        .offset(offset)
        .limit(limit)
    ).all()
