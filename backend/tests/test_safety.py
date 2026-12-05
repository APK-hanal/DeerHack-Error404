from datetime import datetime, timedelta, timezone

import pytest

from app.services.safety import evaluate_freshness, normalize_utc, validate_listing_safety

CHECKLIST = {
    "temperature_held": True,
    "sealed_packaging": True,
    "allergens_labeled": True,
}


def listing(*, category="fresh_produce", status="available", best_before=None, pickup_end=None):
    now = datetime.now(timezone.utc)
    return {
        "category": category,
        "status": status,
        "safety_checklist": CHECKLIST.copy(),
        "best_before": best_before or now + timedelta(hours=2),
        "pickup_end": pickup_end or now + timedelta(hours=2),
    }


def test_normalize_utc_assigns_utc_to_naive_datetimes():
    naive = datetime(2026, 1, 1, 12)
    assert normalize_utc(naive).utcoffset() == timedelta(0)


def test_freshness_marks_urgent_listing():
    now = datetime.now(timezone.utc)
    item = listing(best_before=now + timedelta(minutes=35))
    result = evaluate_freshness(item, now)
    assert result["effective_status"] == "available"
    assert result["is_urgent"] is True
    assert result["minutes_remaining"] == 35


def test_freshness_marks_non_completed_listing_expired():
    now = datetime.now(timezone.utc)
    item = listing(pickup_end=now - timedelta(seconds=1))
    result = evaluate_freshness(item, now)
    assert result["effective_status"] == "expired"
    assert result["is_urgent"] is False
    assert result["minutes_remaining"] == 0


def test_picked_up_listing_is_not_reclassified_as_expired():
    now = datetime.now(timezone.utc)
    item = listing(status="picked_up", pickup_end=now - timedelta(hours=1))
    assert evaluate_freshness(item, now)["effective_status"] == "picked_up"


def test_prepared_meal_requires_future_best_before():
    now = datetime.now(timezone.utc)
    item = listing(category="prepared_meal", best_before=now - timedelta(seconds=1))
    with pytest.raises(ValueError, match="best-before"):
        validate_listing_safety(item, now)


def test_all_safety_checklist_booleans_are_required():
    now = datetime.now(timezone.utc)
    item = listing()
    item["safety_checklist"]["allergens_labeled"] = False
    with pytest.raises(ValueError, match="allergens_labeled"):
        validate_listing_safety(item, now)
