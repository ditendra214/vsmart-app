from app.ai.demand import predict_demand
from app.ai.pricing import calculate_price


parking_zones = [
    {
        "id": "A",
        "name": "Market Street",
        "total_slots": 50,
        "occupied_slots": 32,
        "price_per_hour": 20,
        "latitude": 20.5937,
        "longitude": 78.9629,
    },
    {
        "id": "B",
        "name": "Central Market",
        "total_slots": 40,
        "occupied_slots": 37,
        "price_per_hour": 30,
        "latitude": 20.5945,
        "longitude": 78.9635,
    },
    {
        "id": "C",
        "name": "City Mall",
        "total_slots": 60,
        "occupied_slots": 25,
        "price_per_hour": 15,
        "latitude": 20.5928,
        "longitude": 78.9618,
    },
]


def get_parking_zones():

    zones = []

    for zone in parking_zones:

        available_slots = (
            zone["total_slots"]
            - zone["occupied_slots"]
        )

        occupancy = (
            zone["occupied_slots"]
            / zone["total_slots"]
        ) * 100

        demand = predict_demand(occupancy)

        dynamic_price = calculate_price(
            zone["price_per_hour"],
            demand["level"]
        )

        zones.append({
            **zone,

            "available_slots": available_slots,

            "occupancy": round(
                occupancy,
                2
            ),

            "demand": demand,

            "dynamic_price": dynamic_price
        })

    return zones