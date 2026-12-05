from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    set_access_token_cookie,
    verify_password,
)
from app.database import get_db
from app.models import User, UserRole
from app.schemas import UserCreate, UserRead

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserCreate,
    response: Response,
    db: Session = Depends(get_db),
):
    role = UserRole(payload.role)
    if role not in (UserRole.DONOR, UserRole.RECEIVER):
        raise HTTPException(status_code=400, detail="Only donors and receivers can self-register")
    email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=409, detail="Email is already registered")

    user = User(
        name=payload.name,
        email=email,
        password_hash=hash_password(payload.password),
        role=role,
        org_name=payload.org_name,
        phone=payload.phone,
        address=payload.address,
        verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    set_access_token_cookie(response, create_access_token(user))
    return user


@router.post("/login")
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    set_access_token_cookie(response, create_access_token(user))
    return {"user": UserRead.model_validate(user)}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key="access_token", path="/", httponly=True, samesite="lax")
    return {"status": "ok"}


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)):
    return user
