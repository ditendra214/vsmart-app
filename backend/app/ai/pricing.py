def calculate_price(base_price, demand_level):
    """
    Calculate dynamic parking price based on demand.
    """

    if demand_level == "HIGH":
        return round(base_price * 1.5)

    elif demand_level == "MEDIUM":
        return round(base_price * 1.15)

    return base_price