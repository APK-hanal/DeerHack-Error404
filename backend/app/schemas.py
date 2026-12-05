from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

UserRoleValue = Literal["donor", "receiver", "admin", "volunteer"]
ListingCategoryValue = Literal["prepared_meal", "fresh_produce", "bakery", "dairy", "packaged"]
ListingUnitValue = Literal["kg", "portions", "trays", "loaves", "liters"]
ListingStatusValue = Literal["available", "claimed", "picked_up", "expired", "cancelled"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8)
    role: UserRoleValue = "donor"
    org_name: str | None = None
    phone: str | None = None
    address: str | None = None


class UserRead(ORMModel):
    id: UUID
    name: str
    email: str
    role: UserRoleValue
    org_name: str | None
    verified: bool
    phone: str | None
    address: str | None
    lat: float | None
    lng: float | None
    daily_capacity_kg: float | None
    accepted_categories: list | None
    completed_pickups: int
    total_claims: int
    created_at: datetime


class ListingCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: ListingCategoryValue
    quantity: float = Field(gt=0)
    unit: ListingUnitValue
    estimated_kg: float | None = Field(default=None, gt=0)
    prepared_at: datetime
    best_before: datetime
    pickup_start: datetime
    pickup_end: datetime
    lat: float
    lng: float
    address: str
    photo_url: str | None = None
    safety_checklist: dict | list | None = None


class ListingRead(ORMModel):
    id: UUID
    donor_id: UUID
    title: str
    category: ListingCategoryValue
    quantity: float
    unit: ListingUnitValue
    estimated_kg: float
    prepared_at: datetime
    best_before: datetime
    pickup_start: datetime
    pickup_end: datetime
    lat: float
    lng: float
    address: str
    status: ListingStatusValue
    photo_url: str | None
    safety_checklist: dict | list | None
    created_at: datetime
    updated_at: datetime


class ClaimCreate(BaseModel):
    listing_id: UUID
    quantity_claimed: float = Field(gt=0)
    disclaimer_accepted: bool
    needs_volunteer: bool = False


class ClaimRead(ORMModel):
    id: UUID
    listing_id: UUID
    receiver_id: UUID
    quantity_claimed: float
    confirmed_kg: float | None
    status: str
    pickup_code: str
    disclaimer_accepted: bool
    needs_volunteer: bool
    created_at: datetime
    picked_up_at: datetime | None


class ImpactLogRead(ORMModel):
    id: UUID
    listing_id: UUID
    claim_id: UUID
    kg_rescued: float
    meals_estimated: float
    co2e_estimated: float
    created_at: datetime


class NotificationRead(ORMModel):
    id: UUID
    user_id: UUID
    message: str
    channel: Literal["in_app", "sms_mock"]
    read: bool
    created_at: datetime


class AuditLogRead(ORMModel):
    id: UUID
    entity_type: str
    entity_id: UUID
    action: str
    actor_id: UUID | None
    metadata_json: dict | list | None
    timestamp: datetime
