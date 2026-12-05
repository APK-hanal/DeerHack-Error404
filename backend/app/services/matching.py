import math
from collections.abc import Sequence

MATCH_WEIGHTS = {
    "urgency": 0.30,
    "distance": 0.25,
    "capacity_fit": 0.20,
    "category_match": 0.15,
    "past_reliability": 0.10,
}
EARTH_RADIUS_KM = 6371.0
MAX_URGENCY_MINUTES = 24 * 60


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    lat1_rad, lat2_rad = math.radians(lat1), math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lng = math.radians(lng2 - lng1)
    hav = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(delta_lng / 2) ** 2
    )
    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(min(1.0, hav)))


def compute_match_score(
    *,
    distance_km: float,
    radius_km: float,
    minutes_remaining: float,
    daily_capacity_kg: float | None,
    estimated_kg: float,
    accepted_categories: Sequence[str] | None,
    category: str,
    completed_pickups: int,
    total_claims: int,
) -> dict:
    urgency_score = max(0.0, min(100.0, 100.0 * (1 - minutes_remaining / MAX_URGENCY_MINUTES)))
    if radius_km <= 0:
        distance_score = 100.0 if distance_km == 0 else 0.0
    else:
        distance_score = (
            max(0.0, 100.0 * (1 - distance_km / radius_km))
            if distance_km <= radius_km
            else 0.0
        )

    if daily_capacity_kg is None or daily_capacity_kg <= 0:
        capacity_score = 0.0
    elif estimated_kg <= 0 or daily_capacity_kg >= estimated_kg:
        capacity_score = 100.0
    else:
        capacity_score = 100.0 * daily_capacity_kg / estimated_kg

    normalized_categories = {
        getattr(item, "value", item) for item in (accepted_categories or ())
    }
    category_value = getattr(category, "value", category)
    category_score = (
        100.0
        if not normalized_categories or category_value in normalized_categories
        else 0.0
    )

    if total_claims <= 0:
        reliability_score = 70.0
    else:
        reliability_score = max(
            0.0, min(100.0, 100.0 * completed_pickups / total_claims)
        )

    factor_scores = {
        "urgency": urgency_score,
        "distance": distance_score,
        "capacity_fit": capacity_score,
        "category_match": category_score,
        "past_reliability": reliability_score,
    }
    breakdown = {
        name: {
            "weight": weight,
            "score": round(factor_scores[name], 2),
            "weighted_score": round(factor_scores[name] * weight, 2),
        }
        for name, weight in MATCH_WEIGHTS.items()
    }
    total = sum(item["weighted_score"] for item in breakdown.values())
    return {
        "total": round(max(0.0, min(100.0, total)), 2),
        "distance_km": round(distance_km, 2),
        "breakdown": breakdown,
    }
