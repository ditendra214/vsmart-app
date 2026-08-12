def predict_demand(occupancy):
    """
    Prototype parking demand prediction.

    occupancy is the current parking occupancy percentage.
    """

    if occupancy >= 85:
        return {
            "level": "HIGH",
            "score": 90,
            "prediction": "Parking shortage likely",
            "risk": "CRITICAL"
        }

    elif occupancy >= 60:
        return {
            "level": "MEDIUM",
            "score": 60,
            "prediction": "Parking demand is increasing",
            "risk": "MODERATE"
        }

    else:
        return {
            "level": "LOW",
            "score": 30,
            "prediction": "Parking availability is good",
            "risk": "LOW"
        }