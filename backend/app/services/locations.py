"""Public city & locality coordinates for distance-based delivery coverage.

NOTE: The official competition dataset (twiggy_genie_v1) stores city + lat/lng
coordinates per restaurant, without explicit street/locality labels.
Locality filtering therefore uses real Haversine distance from each outlet's
dataset coordinates to the selected locality's public center coordinates.
"""

from typing import Dict, List, Optional, Tuple

CITY_LOCALITIES: Dict[str, List[Dict[str, object]]] = {
    "Chennai": [
        {"name": "Tambaram", "lat": 12.9249, "lng": 80.1000},
        {"name": "Chromepet", "lat": 12.9516, "lng": 80.1462},
        {"name": "Pallavaram", "lat": 12.9675, "lng": 80.1491},
        {"name": "Velachery", "lat": 12.9815, "lng": 80.2180},
        {"name": "Anna Nagar", "lat": 13.0850, "lng": 80.2101},
        {"name": "T. Nagar", "lat": 13.0418, "lng": 80.2341},
        {"name": "Adyar", "lat": 13.0012, "lng": 80.2565},
        {"name": "Mylapore", "lat": 13.0368, "lng": 80.2676},
        {"name": "Porur", "lat": 13.0382, "lng": 80.1565},
        {"name": "OMR", "lat": 12.9166, "lng": 80.2280},
        {"name": "Perungudi", "lat": 12.9654, "lng": 80.2461},
        {"name": "Vadapalani", "lat": 13.0500, "lng": 80.2121},
        {"name": "Ambattur", "lat": 13.1143, "lng": 80.1548},
        {"name": "Guindy", "lat": 13.0067, "lng": 80.2206},
    ],
    "Bengaluru": [
        {"name": "Indiranagar", "lat": 12.9784, "lng": 77.6408},
        {"name": "Koramangala", "lat": 12.9352, "lng": 77.6245},
        {"name": "HSR Layout", "lat": 12.9121, "lng": 77.6446},
        {"name": "Whitefield", "lat": 12.9698, "lng": 77.7500},
        {"name": "Jayanagar", "lat": 12.9299, "lng": 77.5826},
        {"name": "MG Road", "lat": 12.9756, "lng": 77.6066},
        {"name": "Malleshwaram", "lat": 13.0031, "lng": 77.5643},
        {"name": "Hebbal", "lat": 13.0358, "lng": 77.5970},
    ],
    "Hyderabad": [
        {"name": "Banjara Hills", "lat": 17.4126, "lng": 78.4482},
        {"name": "Jubilee Hills", "lat": 17.4312, "lng": 78.4071},
        {"name": "Gachibowli", "lat": 17.4401, "lng": 78.3489},
        {"name": "Madhapur", "lat": 17.4483, "lng": 78.3915},
        {"name": "Begumpet", "lat": 17.4447, "lng": 78.4664},
        {"name": "Secunderabad", "lat": 17.4399, "lng": 78.4983},
        {"name": "Kondapur", "lat": 17.4600, "lng": 78.3568},
    ],
    "Mumbai": [
        {"name": "Bandra West", "lat": 19.0596, "lng": 72.8295},
        {"name": "Andheri West", "lat": 19.1364, "lng": 72.8296},
        {"name": "Powai", "lat": 19.1176, "lng": 72.9060},
        {"name": "Lower Parel", "lat": 18.9977, "lng": 72.8286},
        {"name": "Dadar", "lat": 19.0178, "lng": 72.8478},
        {"name": "Colaba", "lat": 18.9067, "lng": 72.8147},
        {"name": "Thane West", "lat": 19.2183, "lng": 72.9781},
    ],
    "Delhi": [
        {"name": "Connaught Place", "lat": 28.6315, "lng": 77.2167},
        {"name": "Hauz Khas", "lat": 28.5494, "lng": 77.2001},
        {"name": "Saket", "lat": 28.5245, "lng": 77.2066},
        {"name": "Karol Bagh", "lat": 28.6519, "lng": 77.1909},
        {"name": "Dwarka", "lat": 28.5921, "lng": 77.0460},
        {"name": "Rohini", "lat": 28.7041, "lng": 77.1025},
        {"name": "Lajpat Nagar", "lat": 28.5677, "lng": 77.2433},
    ],
    "Pune": [
        {"name": "Koregaon Park", "lat": 18.5362, "lng": 73.8940},
        {"name": "Kothrud", "lat": 18.5074, "lng": 73.8077},
        {"name": "Viman Nagar", "lat": 18.5679, "lng": 73.9143},
        {"name": "Hinjewadi", "lat": 18.5913, "lng": 73.7389},
        {"name": "Baner", "lat": 18.5590, "lng": 73.7868},
        {"name": "Wakad", "lat": 18.5987, "lng": 73.7688},
    ],
}

DEFAULT_DELIVERY_RADIUS_KM = 15.0


def find_locality_coords(city: Optional[str], locality: Optional[str]) -> Optional[Tuple[float, float]]:
    if not city or not locality:
        return None
    city_key = next((k for k in CITY_LOCALITIES if k.lower() == city.strip().lower()), None)
    if not city_key:
        return None
    for loc in CITY_LOCALITIES[city_key]:
        if str(loc["name"]).lower() == locality.strip().lower():
            return float(loc["lat"]), float(loc["lng"])
    return None


def nearest_locality_label(city: str, lat: float, lng: float) -> Optional[str]:
    """Return the nearest known locality name for display (GPS proximity, not street address)."""
    import math

    city_key = next((k for k in CITY_LOCALITIES if k.lower() == (city or "").strip().lower()), None)
    if not city_key:
        return None

    best_name = None
    best_dist = float("inf")
    for loc in CITY_LOCALITIES[city_key]:
        dlat = math.radians(float(loc["lat"]) - lat)
        dlng = math.radians(float(loc["lng"]) - lng)
        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(math.radians(lat))
            * math.cos(math.radians(float(loc["lat"])))
            * math.sin(dlng / 2) ** 2
        )
        dist = 6371.0 * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        if dist < best_dist:
            best_dist = dist
            best_name = str(loc["name"])
    return best_name
