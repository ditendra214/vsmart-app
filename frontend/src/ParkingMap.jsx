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

      map.setView(
        [location.lat, location.lng],
        16
      );

    }

  }, [location, map]);

  return null;
}


function ParkingMap({ zones = [] }) {

  const [userLocation, setUserLocation] =
    useState(null);

  const [locationError, setLocationError] =
    useState(null);


  useEffect(() => {

    if (!navigator.geolocation) {

      setLocationError(
        "Geolocation is not supported."
      );

      return;
    }


    navigator.geolocation.getCurrentPosition(

      (position) => {

        const lat =
          position.coords.latitude;

        const lng =
          position.coords.longitude;

        console.log(
          "Your location:",
          lat,
          lng
        );

        setUserLocation({
          lat,
          lng,
        });

      },

      (error) => {

        console.error(
          "Location error:",
          error
        );

        setLocationError(
          "Location permission denied."
        );

      },

      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }

    );

  }, []);


  return (

    <div className="real-map">

      <MapContainer

        center={[
          20.5937,
          78.9629,
        ]}

        zoom={16}

        scrollWheelZoom={true}

        style={{
          height: "430px",
          width: "100%",
        }}

      >

        <TileLayer

          attribution="&copy; OpenStreetMap contributors"

          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"

        />


        <LocationController
          location={userLocation}
        />


        {/* PARKING ZONES */}

        {zones.map((zone) => (

          <Marker

            key={zone.id}

            position={[
              Number(zone.latitude),
              Number(zone.longitude),
            ]}

          >

            <Popup>

              <strong>
                {zone.name}
              </strong>

              <br />

              Available:
              {" "}
              {zone.available_slots}

              <br />

              Occupancy:
              {" "}
              {zone.occupancy}%

              <br />

              Price:
              {" "}
              ₹{zone.price_per_hour}/hour

            </Popup>

          </Marker>

        ))}


        {/* USER LOCATION */}

        {userLocation && (

          <Marker

            position={[
              userLocation.lat,
              userLocation.lng,
            ]}

          >

            <Popup>

              <strong>
                📍 You are here
              </strong>

              <br />

              Your current location

            </Popup>

          </Marker>

        )}

      </MapContainer>


      {locationError && (

        <div className="location-warning">

          ⚠️ {locationError}

        </div>

      )}

    </div>

  );
}


export default ParkingMap;