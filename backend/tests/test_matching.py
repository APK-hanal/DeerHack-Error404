import pytest

from app.services.impact import compute_impact, estimate_kg
from app.services.matching import MATCH_WEIGHTS, compute_match_score, haversine_km


def test_haversine_distance_between_kathmandu_and_patan():
    distance = haversine_km(27.7172, 85.3240, 27.6760, 85.3250)
    assert 4.4 < distance < 4.8


def test_match_score_uses_all_five_weighted_factors():
    result = compute_match_score(
        distance_km=5,
        radius_km=15,
        minutes_remaining=60,
        daily_capacity_kg=20,
        estimated_kg=10,
        accepted_categories=["fresh_produce"],
        category="fresh_produce",
        completed_pickups=8,
        total_claims=10,
    )

    assert set(result["breakdown"]) == set(MATCH_WEIGHTS)
    assert sum(MATCH_WEIGHTS.values()) == pytest.approx(1.0)
    assert result["total"] == pytest.approx(
        sum(item["weighted_score"] for item in result["breakdown"].values())
    )
    assert result["breakdown"]["past_reliability"]["score"] == 80


def test_match_score_reduces_capacity_fit_when_listing_exceeds_capacity():
    result = compute_match_score(
        distance_km=0,
        radius_km=15,
        minutes_remaining=60,
        daily_capacity_kg=5,
        estimated_kg=10,
        accepted_categories=[],
        category="prepared_meal",
        completed_pickups=0,
        total_claims=0,
    )
    assert result["breakdown"]["capacity_fit"]["score"] == 50
    assert result["breakdown"]["past_reliability"]["score"] == 70


def test_unit_conversion_and_impact_assumptions():
    assert estimate_kg(5, "portions") == 2.0
    assert estimate_kg(2, "trays") == 6.0
    assert compute_impact(10) == {
        "kg_rescued": 10.0,
        "meals_estimated": 20.0,
        "co2e_estimated": 25.0,
    }
