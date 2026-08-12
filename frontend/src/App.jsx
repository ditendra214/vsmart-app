import { useEffect, useMemo, useState } from "react";
import ParkingMap from "./ParkingMap";

import {
  Car,
  Navigation,
  Search,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  IndianRupee,
  ParkingSquare,
  RefreshCw,
  Clock3,
} from "lucide-react";

import "./App.css";

const API = "http://127.0.0.1:8000";

const DEMO_ZONES = [
  {
    id: "A",
    name: "Market Street",
    total_slots: 50,
    occupied_slots: 32,
    available_slots: 18,
    price_per_hour: 20,
    latitude: 20.5937,
    longitude: 78.9629,
    occupancy: 64,
  },
  {
    id: "B",
    name: "Central Market",
    total_slots: 40,
    occupied_slots: 37,
    available_slots: 3,
    price_per_hour: 30,
    latitude: 20.5945,
    longitude: 78.9635,
    occupancy: 92.5,
  },
  {
    id: "C",
    name: "City Mall",
    total_slots: 60,
    occupied_slots: 25,
    available_slots: 35,
    price_per_hour: 15,
    latitude: 20.5928,
    longitude: 78.9618,
    occupancy: 41.67,
  },
];

function App() {
  const [mode, setMode] = useState("citizen");

  const [zones, setZones] = useState([]);

  const [recommended, setRecommended] = useState(null);

  const [loading, setLoading] = useState(true);

  const [backendOnline, setBackendOnline] = useState(false);

  const [lastUpdated, setLastUpdated] = useState(null);

  const [searchText, setSearchText] = useState("");

  const [reservation, setReservation] = useState(null);

  const [trafficMode, setTrafficMode] = useState(false);

  // =====================================================
  // LOAD PARKING DATA
  // =====================================================

  async function loadParkingData() {
    try {
      setLoading(true);

      console.log(
        "Connecting to:",
        `${API}/parking/zones`
      );

      const zonesResponse = await fetch(
        `${API}/parking/zones`
      );

      console.log(
        "Parking API status:",
        zonesResponse.status
      );

      if (!zonesResponse.ok) {
        throw new Error(
          `Parking API failed: ${zonesResponse.status}`
        );
      }

      const zonesData = await zonesResponse.json();

      console.log(
        "Parking zones received:",
        zonesData
      );

      if (!Array.isArray(zonesData)) {
        throw new Error(
          "Backend did not return parking zone array"
        );
      }

      setZones(zonesData);

      setBackendOnline(true);

      setLastUpdated(
        new Date().toLocaleTimeString()
      );

      // Try AI recommendation endpoint
      try {
        const recommendationResponse =
          await fetch(
            `${API}/parking/recommend`
          );

        if (recommendationResponse.ok) {
          const recommendationData =
            await recommendationResponse.json();

          console.log(
            "AI recommendation:",
            recommendationData
          );

          if (recommendationData.recommended) {
            setRecommended(
              recommendationData.recommended
            );
          }
        }
      } catch (error) {
        console.log(
          "Recommendation endpoint not available yet."
        );
      }
    } catch (error) {
      console.error(
        "Backend connection failed:",
        error
      );

      // Prototype fallback
      setZones(DEMO_ZONES);

      setBackendOnline(false);

      setLastUpdated(
        new Date().toLocaleTimeString()
      );

      console.log(
        "Using vSmart demo parking data."
      );
    } finally {
      setLoading(false);
    }
  }

  // =====================================================
  // INITIAL LOAD + REALTIME REFRESH
  // =====================================================

  useEffect(() => {
    loadParkingData();

    const interval = setInterval(
      loadParkingData,
      15000
    );

    return () => clearInterval(interval);
  }, []);

  // =====================================================
  // vSMART FALLBACK RECOMMENDATION
  // =====================================================

  const fallbackRecommendation = useMemo(() => {
    if (!zones.length) {
      return null;
    }

    const scoredZones = zones.map((zone) => {
      const availabilityScore = Math.min(
        Number(zone.available_slots || 0) * 2,
        100
      );

      const occupancyScore =
        100 - Number(zone.occupancy || 0);

      const priceScore = Math.max(
        0,
        100 -
          Number(zone.price_per_hour || 0) * 3
      );

      const score =
        availabilityScore * 0.5 +
        occupancyScore * 0.3 +
        priceScore * 0.2;

      return {
        ...zone,
        vsmart_score: Math.round(score),
      };
    });

    return scoredZones.sort(
      (a, b) =>
        b.vsmart_score -
        a.vsmart_score
    )[0];
  }, [zones]);

  const activeRecommendation =
    recommended || fallbackRecommendation;

  // =====================================================
  // FIND NEAREST PARKING
  // =====================================================

  function findNearestParking() {
    if (!zones.length) {
      alert(
        "Parking data is not available."
      );
      return;
    }

    // Demo location
    // This is replaced by real GPS below if available.
    const findUsingLocation = (
      userLat,
      userLng
    ) => {
      function distance(
        lat1,
        lon1,
        lat2,
        lon2
      ) {
        const R = 6371;

        const dLat =
          ((lat2 - lat1) * Math.PI) / 180;

        const dLon =
          ((lon2 - lon1) * Math.PI) / 180;

        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(
            (lat1 * Math.PI) / 180
          ) *
            Math.cos(
              (lat2 * Math.PI) / 180
            ) *
            Math.sin(dLon / 2) ** 2;

        return (
          R *
          2 *
          Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
          )
        );
      }

      const nearest = zones
        .map((zone) => ({
          ...zone,
          distance_km: distance(
            userLat,
            userLng,
            Number(zone.latitude),
            Number(zone.longitude)
          ),
        }))
        .sort(
          (a, b) =>
            a.distance_km -
            b.distance_km
        )[0];

      if (!nearest) {
        alert(
          "No parking zone found."
        );
        return;
      }

      const availabilityScore = Math.min(
        Number(nearest.available_slots || 0) *
          2,
        100
      );

      const occupancyScore =
        100 -
        Number(nearest.occupancy || 0);

      const priceScore = Math.max(
        0,
        100 -
          Number(
            nearest.price_per_hour || 0
          ) *
            3
      );

      const vsmartScore = Math.round(
        availabilityScore * 0.5 +
          occupancyScore * 0.3 +
          priceScore * 0.2
      );

      setRecommended({
        ...nearest,

        vsmart_score: vsmartScore,

        demand: {
          level:
            Number(nearest.occupancy) >= 85
              ? "HIGH"
              : Number(nearest.occupancy) >= 65
              ? "MEDIUM"
              : "LOW",
        },
      });

      setTimeout(() => {
        window.scrollTo({
          top: 300,
          behavior: "smooth",
        });
      }, 100);

      alert(
        `Nearest parking found: ${nearest.name}\nDistance: ${nearest.distance_km.toFixed(
          2
        )} km`
      );
    };

    // =================================================
    // REAL GPS
    // =================================================

    if (
      navigator.geolocation
    ) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userLat =
            position.coords.latitude;

          const userLng =
            position.coords.longitude;

          console.log(
            "User GPS:",
            userLat,
            userLng
          );

          findUsingLocation(
            userLat,
            userLng
          );
        },

        (error) => {
          console.log(
            "GPS unavailable:",
            error
          );

          // Demo fallback location
          findUsingLocation(
            20.5937,
            78.9629
          );
        },

        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000,
        }
      );
    } else {
      // Browser does not support GPS
      findUsingLocation(
        20.5937,
        78.9629
      );
    }
  }

  // =====================================================
  // RESERVE PARKING
  // =====================================================

  function reserveParking() {
    if (!activeRecommendation) {
      alert(
        "Find a parking zone first."
      );
      return;
    }

    const slot =
      `${activeRecommendation.id}-${Math.floor(
        Math.random() * 40
      ) + 1}`;

    const price =
      activeRecommendation.dynamic_price ??
      activeRecommendation.price_per_hour ??
      0;

    setReservation({
      zone: activeRecommendation.name,
      slot: slot,
      duration: 1,
      price: price,
    });

    alert(
      `Parking reserved successfully!\n\n${activeRecommendation.name}\nSlot: ${slot}\nDuration: 1 hour\nTotal: ₹${price}`
    );
  }

  // =====================================================
  // TRAFFIC SURGE SIMULATION
  // =====================================================

  function simulateTraffic() {
    setTrafficMode(true);

    setZones((prev) =>
      prev.map((zone) => {
        const increase =
          Number(zone.occupancy) > 80
            ? 7
            : 17;

        const newOccupancy =
          Math.min(
            100,
            Number(zone.occupancy) +
              increase
          );

        const newAvailable =
          Math.max(
            0,
            Math.round(
              Number(zone.total_slots) *
                (1 -
                  newOccupancy / 100)
            )
          );

        const newOccupied =
          Number(zone.total_slots) -
          newAvailable;

        return {
          ...zone,

          occupancy:
            Number(
              newOccupancy.toFixed(1)
            ),

          available_slots:
            newAvailable,

          occupied_slots:
            newOccupied,
        };
      })
    );
  }

  // =====================================================
  // DYNAMIC PRICING
  // =====================================================

  function calculateDynamicPrice(zone) {
    const occupancy =
      Number(zone.occupancy);

    let multiplier = 1;

    if (occupancy >= 90) {
      multiplier = 1.5;
    } else if (occupancy >= 75) {
      multiplier = 1.25;
    } else if (occupancy < 40) {
      multiplier = 0.85;
    }

    return Math.round(
      Number(
        zone.price_per_hour || 0
      ) * multiplier
    );
  }

  // =====================================================
  // SEARCH PARKING
  // =====================================================

  function handleSearch() {
    const search =
      searchText.trim().toLowerCase();

    if (!search) {
      alert(
        "Please enter a parking location."
      );
      return;
    }

    console.log(
      "Searching for:",
      search
    );

    const match = zones.find(
      (zone) => {
        const name =
          String(zone.name || "")
            .toLowerCase();

        const id =
          String(zone.id || "")
            .toLowerCase();

        return (
          name.includes(search) ||
          id === search
        );
      }
    );

    if (!match) {
      const availableNames =
        zones.length > 0
          ? zones
              .map(
                (zone) => zone.name
              )
              .join(", ")
          : "No parking zones loaded";

      alert(
        `No matching parking zone found.

Available zones:
${availableNames}

Try:
Market
Central Market
City Mall`
      );

      return;
    }

    console.log(
      "Parking zone selected:",
      match
    );

    const dynamicPrice =
      calculateDynamicPrice(match);

    const vsmartScore =
      Math.round(
        Math.min(
          Number(
            match.available_slots || 0
          ) * 2,
          100
        ) *
          0.5 +
          (100 -
            Number(
              match.occupancy || 0
            )) *
            0.3 +
          Math.max(
            0,
            100 -
              Number(
                match.price_per_hour ||
                  0
              ) *
                3
          ) *
            0.2
      );

    setRecommended({
      ...match,

      dynamic_price:
        dynamicPrice,

      vsmart_score:
        vsmartScore,

      demand:
        match.demand || {
          level:
            Number(
              match.occupancy
            ) >= 85
              ? "HIGH"
              : Number(
                    match.occupancy
                  ) >= 65
              ? "MEDIUM"
              : "LOW",
        },
    });

    setTimeout(() => {
      window.scrollTo({
        top: 300,
        behavior: "smooth",
      });
    }, 100);
  }

  return (
    <div className="app">

      {/* NAVBAR */}

      <header className="navbar">

        <div className="brand">

          <div className="brand-icon">
            <Car size={23} />
          </div>

          <div>
            <h1>vSmart</h1>

            <span>
              Intelligent Urban Parking
            </span>
          </div>

        </div>

        <div className="mode-switch">

          <button
            className={
              mode === "citizen"
                ? "mode active"
                : "mode"
            }
            onClick={() =>
              setMode("citizen")
            }
          >
            Citizen
          </button>

          <button
            className={
              mode === "authority"
                ? "mode active"
                : "mode"
            }
            onClick={() =>
              setMode("authority")
            }
          >
            Authority
          </button>

        </div>

      </header>

      <main>

        {mode === "citizen" ? (

          <CitizenDashboard
            zones={zones}
            recommended={
              activeRecommendation
            }
            loading={loading}
            backendOnline={
              backendOnline
            }
            lastUpdated={
              lastUpdated
            }
            searchText={
              searchText
            }
            setSearchText={
              setSearchText
            }
            handleSearch={
              handleSearch
            }
            findNearestParking={
              findNearestParking
            }
            reserveParking={
              reserveParking
            }
            reservation={
              reservation
            }
            refresh={
              loadParkingData
            }
            trafficMode={
              trafficMode
            }
            simulateTraffic={
              simulateTraffic
            }
            calculateDynamicPrice={
              calculateDynamicPrice
            }
          />

        ) : (

          <AuthorityDashboard
            zones={zones}
            loading={loading}
            backendOnline={
              backendOnline
            }
            lastUpdated={
              lastUpdated
            }
            refresh={
              loadParkingData
            }
            trafficMode={
              trafficMode
            }
            simulateTraffic={
              simulateTraffic
            }
            calculateDynamicPrice={
              calculateDynamicPrice
            }
          />

        )}

      </main>

    </div>
  );
}


/* =====================================================
   CITIZEN DASHBOARD
===================================================== */

function CitizenDashboard({
  zones,
  recommended,
  loading,
  backendOnline,
  lastUpdated,
  searchText,
  setSearchText,
  handleSearch,
  findNearestParking,
  reserveParking,
  reservation,
  refresh,
  trafficMode,
  simulateTraffic,
  calculateDynamicPrice,
}) {

  return (
    <>

      {/* HERO */}

      <section className="hero">

        <div className="hero-label">
          SMART PARKING
        </div>

        <h2>
          Find parking before
          <span>
            {" "}
            congestion finds you.
          </span>
        </h2>

        <p>
          vSmart combines real-time
          parking data, AI
          recommendations and live maps
          to help drivers find the best
          available parking.
        </p>

        {/* SEARCH */}

        <div className="search-box">

          <Search size={21} />

          <input
            value={searchText}
            onChange={(event) =>
              setSearchText(
                event.target.value
              )
            }
            onKeyDown={(event) => {
              if (
                event.key === "Enter"
              ) {
                handleSearch();
              }
            }}
            placeholder="Search Market Street, City Mall..."
          />

          <button
            onClick={handleSearch}
          >
            Find Parking
          </button>

        </div>

        {/* GPS BUTTON */}

        <button
          onClick={
            findNearestParking
          }
          className="primary-button"
          style={{
            marginTop: "12px",
          }}
        >
          📍 Find Nearest Parking
        </button>

        {/* SYSTEM STATUS */}

        <div className="system-mini-status">

          <div className="status-left">

            <span
              className={
                backendOnline
                  ? "status-dot online"
                  : "status-dot offline"
              }
            />

            {backendOnline
              ? "Live parking data connected"
              : "Demo mode — backend offline"}

          </div>

          <div className="updated">

            <Clock3 size={14} />

            {lastUpdated
              ? `Updated ${lastUpdated}`
              : "Waiting for data"}

          </div>

          <button
            className="refresh-button"
            onClick={refresh}
            title="Refresh parking data"
          >

            <RefreshCw
              size={15}
              className={
                loading
                  ? "spin"
                  : ""
              }
            />

          </button>

        </div>

      </section>


      {/* RESERVATION */}

      {reservation && (

        <section className="recommendation">

          <div className="recommend-header">

            <div>

              <div className="ai-label">
                <ShieldCheck size={17} />
                PARKING RESERVED
              </div>

              <h3>
                {reservation.zone}
              </h3>

            </div>

            <div className="best-badge">
              ✓ Confirmed
            </div>

          </div>

          <div className="recommend-grid">

            <Info
              icon={<ParkingSquare />}
              label="Slot"
              value={
                reservation.slot
              }
            />

            <Info
              icon={<Clock3 />}
              label="Duration"
              value="1 hour"
            />

            <Info
              icon={<IndianRupee />}
              label="Total"
              value={`₹${reservation.price}`}
            />

          </div>

          <div className="recommend-actions">

            <button
              className="secondary-button"
              onClick={() =>
                alert(
                  "Navigation started."
                )
              }
            >
              <Navigation size={18} />
              Navigate
            </button>

          </div>

        </section>

      )}


      {/* AI RECOMMENDATION */}

      {recommended && (

        <section className="recommendation">

          <div className="recommend-header">

            <div>

              <div className="ai-label">

                <Sparkles size={17} />

                AI RECOMMENDATION

              </div>

              <h3>
                {recommended.name}
              </h3>

            </div>

            <div className="best-badge">

              <ShieldCheck size={16} />

              Best Choice

            </div>

          </div>


          <div className="recommend-grid">

            <Info
              icon={<ParkingSquare />}
              label="Available"
              value={`${recommended.available_slots ?? 0} spaces`}
            />

            <Info
              icon={<Car />}
              label="Occupancy"
              value={`${recommended.occupancy ?? 0}%`}
            />

            <Info
              icon={<IndianRupee />}
              label="Dynamic Price"
              value={`₹${
                recommended.dynamic_price ??
                calculateDynamicPrice(
                  recommended
                )
              }/hr`}
            />

            <Info
              icon={<Sparkles />}
              label="Demand"
              value={
                recommended.demand?.level ||
                getDemandLevel(
                  recommended.occupancy
                )
              }
            />

            <Info
              icon={<Sparkles />}
              label="vSmart Score"
              value={
                recommended.vsmart_score !==
                undefined
                  ? `${recommended.vsmart_score}/100`
                  : "AI"
              }
            />

            {recommended.distance_km !==
              undefined && (

              <Info
                icon={<Navigation />}
                label="Distance"
                value={`${Number(
                  recommended.distance_km
                ).toFixed(2)} km`}
              />

            )}

          </div>


          {/* ACTION BUTTONS */}

          <div className="recommend-actions">

            <button
              className="primary-button"
              onClick={
                reserveParking
              }
            >

              <ParkingSquare
                size={18}
              />

              Reserve Parking

            </button>


            <button
              className="secondary-button"
              onClick={() =>
                openNavigation(
                  recommended
                )
              }
            >

              <Navigation
                size={18}
              />

              Navigate

            </button>

          </div>

        </section>

      )}


      {/* TRAFFIC SIMULATION */}

      <section
        className="recommendation"
        style={{
          marginTop: "20px",
        }}
      >

        <div className="recommend-header">

          <div>

            <div className="ai-label">

              <AlertTriangle
                size={17}
              />

              AI TRAFFIC PREDICTION

            </div>

            <h3>
              Traffic Surge Simulator
            </h3>

          </div>

        </div>

        <p>
          Simulate increased vehicle
          arrivals to see how vSmart
          predicts parking pressure.
        </p>

        <button
          onClick={
            simulateTraffic
          }
          className="primary-button"
        >
          ⚡ Simulate Traffic Surge
        </button>

        {trafficMode && (

          <p
            style={{
              marginTop: "12px",
              fontWeight: "600",
            }}
          >
            ⚠ Traffic surge predicted.
            Parking demand has increased.
          </p>

        )}

      </section>


      {/* LIVE MAP */}

      <section className="map-card">

        <div className="map-header">

          <div>

            <h3>
              Live Parking Network
            </h3>

            <p>
              Real-time parking zones
            </p>

          </div>

          <div className="live">

            <span></span>

            LIVE

          </div>

        </div>

        {zones.length > 0 ? (

          <ParkingMap
            zones={zones}
          />

        ) : (

          <div className="map-loading">

            {loading
              ? "Loading parking network..."
              : "No parking zones available"}

          </div>

        )}

      </section>


      {/* PARKING ZONES */}

      <section className="zones-section">

        <div className="section-heading">

          <div>

            <span>
              PARKING NETWORK
            </span>

            <h3>
              Available Zones
            </h3>

          </div>

          <span>
            {zones.length} zones monitored
          </span>

        </div>


        <div className="zone-grid">

          {zones.map((zone) => (

            <ParkingZone
              key={zone.id}
              zone={zone}
              calculateDynamicPrice={
                calculateDynamicPrice
              }
            />

          ))}

        </div>

      </section>

    </>
  );
}


/* =====================================================
   AUTHORITY DASHBOARD
===================================================== */

function AuthorityDashboard({
  zones,
  loading,
  backendOnline,
  lastUpdated,
  refresh,
  trafficMode,
  simulateTraffic,
  calculateDynamicPrice,
}) {

  const totalSpaces =
    zones.reduce(
      (sum, zone) =>
        sum +
        Number(
          zone.total_slots || 0
        ),
      0
    );

  const occupied =
    zones.reduce(
      (sum, zone) =>
        sum +
        Number(
          zone.occupied_slots || 0
        ),
      0
    );

  const available =
    totalSpaces - occupied;

  const occupancy =
    totalSpaces
      ? Math.round(
          (occupied /
            totalSpaces) *
            100
        )
      : 0;

  const highDemandZones =
    zones.filter(
      (zone) =>
        Number(
          zone.occupancy
        ) >= 85
    );

  const totalRevenue =
    zones.reduce(
      (sum, zone) =>
        sum +
        Number(
          zone.occupied_slots || 0
        ) *
          Number(
            calculateDynamicPrice(
              zone
            ) || 0
          ),
      0
    );

  return (
    <>

      {/* AUTHORITY HEADER */}

      <section className="authority-hero">

        <div>

          <div className="hero-label">
            CITY CONTROL CENTER
          </div>

          <h2>
            Parking Intelligence
            Dashboard
          </h2>

          <p>
            Monitor, predict and
            optimize urban parking
            in real time.
          </p>

        </div>

        <div className="system-status">

          <span></span>

          {backendOnline
            ? "System Operational"
            : "Demo System"}

        </div>

      </section>


      {/* STATISTICS */}

      <section className="stats-grid">

        <Stat
          label="Total Occupancy"
          value={`${occupancy}%`}
          icon={<Car />}
          trend="LIVE"
        />

        <Stat
          label="Available Spaces"
          value={available}
          icon={
            <ParkingSquare />
          }
          trend="LIVE"
        />

        <Stat
          label="Parking Revenue"
          value={`₹${totalRevenue.toLocaleString()}`}
          icon={
            <IndianRupee />
          }
          trend="ESTIMATED"
        />

        <Stat
          label="High Demand Zones"
          value={
            highDemandZones.length
          }
          icon={
            <AlertTriangle />
          }
          trend={
            highDemandZones.length
              ? "Action required"
              : "Normal"
          }
        />

      </section>


      {/* CONTROL PANELS */}

      <section className="authority-grid">

        {/* PREDICTION */}

        <div className="panel">

          <div className="panel-title">

            <div>

              <span>
                AI PREDICTION
              </span>

              <h3>
                Demand Forecast
              </h3>

            </div>

            <div
              className={
                highDemandZones.length
                  ? "danger"
                  : "safe-badge"
              }
            >

              <AlertTriangle
                size={16}
              />

              {highDemandZones.length
                ? "High Risk"
                : "Normal"}

            </div>

          </div>


          {highDemandZones.length >
          0 ? (

            <>

              <div className="prediction">

                <div className="prediction-number">

                  {
                    highDemandZones[0]
                      .occupancy
                  }%

                </div>

                <div>

                  <strong>
                    {
                      highDemandZones[0]
                        .name
                    }
                  </strong>

                  <p>
                    Parking shortage
                    risk is high.
                    vSmart recommends
                    monitoring this zone
                    closely.
                  </p>

                </div>

              </div>

              <div className="progress">

                <div
                  style={{
                    width: `${Math.min(
                      100,
                      Number(
                        highDemandZones[0]
                          .occupancy
                      )
                    )}%`,
                  }}
                />

              </div>

              <div className="prediction-footer">

                <span>
                  Current occupancy
                </span>

                <strong>
                  Demand rising
                </strong>

              </div>

            </>

          ) : (

            <div className="prediction">

              <div className="prediction-number">
                {occupancy}%
              </div>

              <div>

                <strong>
                  Network Stable
                </strong>

                <p>
                  No critical parking
                  shortage detected
                  right now.
                </p>

              </div>

            </div>

          )}

        </div>


        {/* SIMULATOR */}

        <TrafficSimulator
          zones={zones}
          refresh={refresh}
        />

      </section>


      {/* LIVE ZONES */}

      <section className="zones-section">

        <div className="section-heading">

          <div>

            <span>
              MONITORING
            </span>

            <h3>
              Live Parking Zones
            </h3>

          </div>

          <div className="live">

            <span></span>

            LIVE

          </div>

        </div>


        <div className="zone-grid">

          {zones.map((zone) => (

            <ParkingZone
              key={zone.id}
              zone={zone}
              calculateDynamicPrice={
                calculateDynamicPrice
              }
            />

          ))}

        </div>

      </section>

    </>
  );
}


/* =====================================================
   TRAFFIC SIMULATOR
===================================================== */

function TrafficSimulator({
  zones,
  refresh,
}) {

  const [simulation, setSimulation] =
    useState(false);

  const [simulatedZones, setSimulatedZones] =
    useState([]);


  function runSimulation() {

    if (!zones.length) {
      return;
    }

    const result =
      zones.map((zone) => {

        const increase =
          Math.floor(
            Math.random() * 15
          ) + 8;

        const newOccupancy =
          Math.min(
            100,
            Number(
              zone.occupancy
            ) + increase
          );

        const newAvailable =
          Math.max(
            0,
            Number(
              zone.total_slots
            ) -
              Math.round(
                Number(
                  zone.total_slots
                ) *
                  newOccupancy /
                  100
              )
          );

        return {
          ...zone,

          simulatedOccupancy:
            Number(
              newOccupancy.toFixed(1)
            ),

          simulatedAvailable:
            newAvailable,
        };

      });

    setSimulatedZones(
      result
    );

    setSimulation(true);
  }


  return (

    <div className="panel simulation">

      <span>
        AI SIMULATION
      </span>

      <h3>
        Traffic Surge Simulator
      </h3>

      {!simulation ? (

        <>

          <p>
            Simulate increased vehicle
            arrivals and observe how
            vSmart predicts parking
            pressure.
          </p>

          <button
            onClick={
              runSimulation
            }
          >
            ⚡ Run 30-Minute Simulation
          </button>

        </>

      ) : (

        <>

          <div className="simulation-result">

            <strong>
              ⚠ Traffic surge detected
            </strong>

            <p>
              Predicted parking pressure
              after 30 minutes:
            </p>

            {simulatedZones.map(
              (zone) => (

                <div
                  className="simulation-row"
                  key={zone.id}
                >

                  <span>
                    {zone.name}
                  </span>

                  <strong>
                    {
                      zone.simulatedOccupancy
                    }%
                  </strong>

                </div>

              )
            )}

          </div>

          <button
            onClick={() => {
              setSimulation(
                false
              );

              setSimulatedZones(
                []
              );

              refresh();
            }}
          >
            Reset Simulation
          </button>

        </>

      )}

    </div>
  );
}


/* =====================================================
   PARKING ZONE CARD
===================================================== */

function ParkingZone({
  zone,
  calculateDynamicPrice,
}) {

  const level =
    getDemandLevel(
      zone.occupancy
    ).toLowerCase();

  const dynamicPrice =
    calculateDynamicPrice
      ? calculateDynamicPrice(
          zone
        )
      : zone.price_per_hour;


  return (

    <div className="parking-zone">

      <div className="zone-top">

        <div>

          <div className="zone-icon">

            <ParkingSquare
              size={19}
            />

          </div>

          <h4>
            {zone.name}
          </h4>

        </div>

        <span
          className={`status ${level}`}
        >
          {level.toUpperCase()}
        </span>

      </div>


      <div className="occupancy">

        <div>

          <span>
            Occupancy
          </span>

          <strong>
            {zone.occupancy}%
          </strong>

        </div>

        <div className="bar">

          <div
            className={`bar-fill ${level}`}
            style={{
              width: `${Math.min(
                100,
                Number(
                  zone.occupancy || 0
                )
              )}%`,
            }}
          />

        </div>

      </div>


      <div className="zone-bottom">

        <div>

          <span>
            Available
          </span>

          <strong>
            {zone.available_slots}
          </strong>

        </div>

        <div>

          <span>
            Price
          </span>

          <strong>
            ₹{dynamicPrice}/hr
          </strong>

        </div>

      </div>

    </div>
  );
}


/* =====================================================
   INFO CARD
===================================================== */

function Info({
  icon,
  label,
  value,
}) {

  return (

    <div className="info-card">

      <div className="info-icon">
        {icon}
      </div>

      <div>

        <span>
          {label}
        </span>

        <strong>
          {value}
        </strong>

      </div>

    </div>
  );
}


/* =====================================================
   STAT CARD
===================================================== */

function Stat({
  label,
  value,
  icon,
  trend,
}) {

  return (

    <div className="stat-card">

      <div className="stat-icon">
        {icon}
      </div>

      <span>
        {label}
      </span>

      <strong>
        {value}
      </strong>

      <small>
        {trend}
      </small>

    </div>
  );
}


/* =====================================================
   HELPERS
===================================================== */

function getDemandLevel(
  occupancy = 0
) {

  const value =
    Number(
      occupancy || 0
    );

  if (value >= 85) {
    return "HIGH";
  }

  if (value >= 65) {
    return "MEDIUM";
  }

  return "LOW";
}


/* =====================================================
   GOOGLE MAPS NAVIGATION
===================================================== */

function openNavigation(zone) {

  if (
    zone.latitude === undefined ||
    zone.longitude === undefined
  ) {
    alert(
      "Navigation coordinates are not available."
    );

    return;
  }

  const url =
    `https://www.google.com/maps/dir/?api=1&destination=${zone.latitude},${zone.longitude}`;

  window.open(
    url,
    "_blank"
  );
}


export default App;