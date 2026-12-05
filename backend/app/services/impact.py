from app.models import ListingUnit

UNIT_TO_KG = {
    ListingUnit.KG: 1.0,
    ListingUnit.PORTIONS: 0.4,
    ListingUnit.TRAYS: 3.0,
    ListingUnit.LOAVES: 0.5,
    ListingUnit.LITERS: 1.0,
    "kg": 1.0,
    "portions": 0.4,
    "trays": 3.0,
    "loaves": 0.5,
    "liters": 1.0,
}

IMPACT_ASSUMPTIONS = {
    "unit_to_kg": {
        "kg": 1.0,
        "portions": 0.4,
        "trays": 3.0,
        "loaves": 0.5,
        "liters": 1.0,
    },
    "meals_per_kg": 2.0,
    "co2e_kg_per_kg_rescued": 2.5,
}


def estimate_kg(quantity: float, unit: ListingUnit | str) -> float:
    try:
        conversion = UNIT_TO_KG[unit]
    except KeyError as error:
        raise ValueError(f"Unsupported listing unit: {unit}") from error
    if quantity < 0:
        raise ValueError("Quantity cannot be negative")
    return float(quantity) * conversion


def compute_impact(kg_rescued: float) -> dict[str, float]:
    if kg_rescued < 0:
        raise ValueError("Rescued weight cannot be negative")
    return {
        "kg_rescued": float(kg_rescued),
        "meals_estimated": float(kg_rescued) / 0.5,
        "co2e_estimated": float(kg_rescued) * 2.5,
    }
