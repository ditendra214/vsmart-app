def calculate_score(zone):

    availability_score = (
        zone["available_slots"]
        / zone["total_slots"]
    ) * 40

    demand_score = (
        (100 - zone["demand"]["score"])
        / 100
    ) * 30

    price_score = max(
        0,
        20 - zone["dynamic_price"]
    )

    risk_score = 10

    if zone["demand"]["risk"] == "CRITICAL":
        risk_score = 0

    elif zone["demand"]["risk"] == "MODERATE":
        risk_score = 5

    return round(
        availability_score
        + demand_score
        + price_score
        + risk_score,
        2
    )


def recommend_parking(zones):

    scored_zones = []

    for zone in zones:

        score = calculate_score(zone)

        scored_zones.append({
            **zone,
            "recommendation_score": score
        })

    scored_zones.sort(
        key=lambda x: x["recommendation_score"],
        reverse=True
    )

    return scored_zones