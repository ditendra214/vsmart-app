import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";

import L from "leaflet";
import { useEffect, useState } from "react";

import "leaflet/dist/leaflet.css";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

function LocationController({ location }) {
  const map = useMap();

  useEffect(() => {
    if (location) {
      map.setView([location.lat, location.lng], 16);
    }
  }, [location, map]);

  return null;
}

function ParkingMap({ zones = [], onReserveZone }) {
  const [userLocation, setUserLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (error) => {
        console.log("GPS Location error fallback:", error);
        setLocationError("GPS fallback mode (Demo Center)");
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 30000,
      }
    );
  }, []);

  return (
    <div className="real-map">
      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={16}
        scrollWheelZoom={true}
        style={{
          height: "430px",
          width: "100%",
        }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <LocationController location={userLocation} />

        {/* PARKING ZONES MARKERS */}
        {zones.map((zone) => {
          const occ = Number(zone.occupancy || 0);
          const isHigh = occ >= 85;
          const isMed = occ >= 60 && occ < 85;

          return (
            <Marker
              key={zone.id}
              position={[Number(zone.latitude), Number(zone.longitude)]}
            >
              <Popup>
                <div style={{ padding: "4px", minWidth: "160px" }}>
                  <strong style={{ fontSize: "15px", color: "#0f172a" }}>
                    {zone.name}
                  </strong>
                  <div
                    style={{
                      margin: "4px 0 8px",
                      fontSize: "12px",
                      lineHeight: "1.5",
                      color: "#475569",
                    }}
                  >
                    <div>
                      <strong>Occupancy:</strong> {zone.occupancy}%{" "}
                      <span
                        style={{
                          color: isHigh
                            ? "#ef4444"
                            : isMed
                            ? "#d97706"
                            : "#16a34a",
                          fontWeight: "bold",
                        }}
                      >
                        ({isHigh ? "High" : isMed ? "Medium" : "Low"})
                      </span>
                    </div>
                    <div>
                      <strong>Available:</strong> {zone.available_slots} spaces
                    </div>
                    <div>
                      <strong>Price:</strong> ₹
                      {zone.dynamic_price ?? zone.price_per_hour}/hr
                    </div>
                    <div>
                      ⚡ <strong>EV Chargers:</strong> 4 Available
                    </div>
                  </div>
                  {onReserveZone && (
                    <button
                      onClick={() => onReserveZone(zone)}
                      style={{
                        width: "100%",
                        background: "#1677ff",
                        color: "#ffffff",
                        border: "none",
                        padding: "6px 10px",
                        borderRadius: "6px",
                        fontWeight: "bold",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Reserve Slot Now
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* USER LOCATION MARKER */}
        {userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]}>
            <Popup>
              <strong>📍 Driver Location</strong>
              <br />
              Your current GPS position
            </Popup>
          </Marker>
        )}
      </MapContainer>

      {locationError && (
        <div className="location-warning">⚠️ {locationError}</div>
      )}
    </div>
  );
}

export default ParkingMap;