import math
from datetime import datetime, timezone
from typing import Any


REQUIRED_CHECKLIST_ITEMS = (
    "temperature_held",
    "sealed_packaging",
    "allergens_labeled",
)


def normalize_utc(value: datetime) -> datetime:
    if not isinstance(value, datetime):
        raise TypeError("Expected a datetime value")
    if value.tzinfo is None or value.utcoffset() is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _value(listing: Any, key: str, default: Any = None) -> Any:
    if isinstance(listing, dict):
        return listing.get(key, default)
    return getattr(listing, key, default)


def _enum_value(value: Any) -> Any:
    return getattr(value, "value", value)


def validate_listing_safety(listing: Any, now: datetime | None = None) -> bool:
    now_utc = normalize_utc(now or datetime.now(timezone.utc))
    checklist = _value(listing, "safety_checklist")
    if not isinstance(checklist, dict):
        raise ValueError("Safety checklist must be an object")

    missing = [key for key in REQUIRED_CHECKLIST_ITEMS if checklist.get(key) is not True]
    if missing:
        raise ValueError(f"Safety checklist must confirm: {', '.join(missing)}")

    pickup_end = _value(listing, "pickup_end")
    if pickup_end is None or normalize_utc(pickup_end) <= now_utc:
        raise ValueError("Pickup end must be in the future")

    if _enum_value(_value(listing, "category")) == "prepared_meal":
        best_before = _value(listing, "best_before")
        if best_before is None or normalize_utc(best_before) <= now_utc:
            raise ValueError("Prepared-meal best-before time must be in the future")
    return True


def evaluate_freshness(listing: Any, now: datetime | None = None) -> dict[str, Any]:
    now_utc = normalize_utc(now or datetime.now(timezone.utc))
    pickup_end = normalize_utc(_value(listing, "pickup_end"))
    best_before = normalize_utc(_value(listing, "best_before"))
    cutoff = min(pickup_end, best_before)
    seconds_remaining = (cutoff - now_utc).total_seconds()
    minutes_remaining = max(0, math.ceil(seconds_remaining / 60))

    status_value = _enum_value(_value(listing, "status", "available"))
    effective_status = status_value
    if status_value in ("available", "claimed") and seconds_remaining <= 0:
        effective_status = "expired"

    return {
        "effective_status": effective_status,
        "is_urgent": effective_status == "available" and 0 <= seconds_remaining <= 3600,
        "minutes_remaining": minutes_remaining,
    }
