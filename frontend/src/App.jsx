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
  Video,
  Zap,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  X,
  Filter,
  Terminal,
  Grid,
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
    occupancy: 64.0,
    ev_slots: 4,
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
    ev_slots: 2,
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
    occupancy: 41.7,
    ev_slots: 8,
  },
];

// Initial AI Log Feed entries
const INITIAL_AI_LOGS = [
  { time: "10:24:15", type: "CV", text: "CAM-01 [Market St]: KA-01-EV-4092 entered bay A-12 (AI 96% confidence)" },
  { time: "10:24:08", type: "PRICING", text: "Central Market demand threshold exceeded (92.5%) -> Surge pricing set to ₹45/hr" },
  { time: "10:23:50", type: "PREDICT", text: "Parking shortage predicted for Central Market within 15 minutes" },
  { time: "10:23:42", type: "REROUTE", text: "Traffic reroute recommended: Redirect incoming vehicles to City Mall" },
];

function getPricingDetails(zone) {
  if (!zone) {
    return {
      basePrice: 20,
      dynamicPrice: 20,
      surgePercent: 0,
      demandLevel: "LOW",
      label: "Standard Rate",
      isSurge: false,
      isDiscount: false,
    };
  }

  const basePrice = Number(zone.price_per_hour || 20);
  const occupancy = Number(zone.occupancy || 0);

  let multiplier = 1;
  let demandLevel = "LOW";
  let label = "Standard Rate";

  if (occupancy >= 90) {
    multiplier = 1.5;
    demandLevel = "HIGH";
    label = "High Demand Surge (+50%)";
  } else if (occupancy >= 75) {
    multiplier = 1.25;
    demandLevel = "HIGH";
    label = "Demand Surge (+25%)";
  } else if (occupancy >= 60) {
    multiplier = 1.15;
    demandLevel = "MEDIUM";
    label = "Moderate Surge (+15%)";
  } else if (occupancy < 40) {
    multiplier = 0.85;
    demandLevel = "LOW";
    label = "Off-Peak Discount (-15%)";
  } else {
    demandLevel = "MEDIUM";
  }

  const dynamicPrice = Math.round(basePrice * multiplier);
  const surgePercent = Math.round((multiplier - 1) * 100);

  return {
    basePrice,
    dynamicPrice,
    surgePercent,
    demandLevel,
    label,
    isSurge: surgePercent > 0,
    isDiscount: surgePercent < 0,
  };
}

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
  const [noticeMessage, setNoticeMessage] = useState(null);

  // Filters state
  const [activeFilter, setActiveFilter] = useState("all");

  // Reservation / Payment Modal State
  const [bookingModalState, setBookingModalState] = useState(null);

  // Selected Zone for Digital Twin Slot Grid Visualizer
  const [selectedSlotZoneId, setSelectedSlotZoneId] = useState("C");

  // AI Event logs
  const [aiLogs, setAiLogs] = useState(INITIAL_AI_LOGS);

  // Load parking data from API or fallbacks
  async function loadParkingData() {
    try {
      setLoading(true);
      const zonesResponse = await fetch(`${API}/parking/zones`);
      if (!zonesResponse.ok) {
        throw new Error(`Parking API failed: ${zonesResponse.status}`);
      }

      const zonesData = await zonesResponse.json();
      if (!Array.isArray(zonesData)) {
        throw new Error("Backend did not return parking zone array");
      }

      setZones(zonesData);
      setBackendOnline(true);
      setLastUpdated(new Date().toLocaleTimeString());

      try {
        const recResp = await fetch(`${API}/parking/recommend`);
        if (recResp.ok) {
          const recData = await recResp.json();
          if (recData.recommended) {
            setRecommended(recData.recommended);
          }
        }
      } catch (err) {
        console.log("Recommendation API fallback.");
      }
    } catch (error) {
      setZones(DEMO_ZONES);
      setBackendOnline(false);
      setLastUpdated(new Date().toLocaleTimeString());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadParkingData();
    const interval = setInterval(loadParkingData, 15000);
    return () => clearInterval(interval);
  }, []);

  // Compute filtered zones
  const filteredZones = useMemo(() => {
    if (activeFilter === "ev") {
      return zones.filter((z) => (z.ev_slots || 4) >= 4);
    }
    if (activeFilter === "low_cost") {
      return zones.filter((z) => (z.price_per_hour || 20) <= 20);
    }
    if (activeFilter === "high_availability") {
      return zones.filter((z) => (z.available_slots || 0) >= 15);
    }
    return zones;
  }, [zones, activeFilter]);

  // Compute active recommendation
  const fallbackRecommendation = useMemo(() => {
    if (!zones.length) return null;

    const scored = zones.map((zone) => {
      const availabilityScore = Math.min(
        Number(zone.available_slots || 0) * 2,
        100
      );
      const occupancyScore = 100 - Number(zone.occupancy || 0);
      const pricing = getPricingDetails(zone);
      const priceScore = Math.max(0, 100 - pricing.dynamicPrice * 3);

      const score =
        availabilityScore * 0.5 + occupancyScore * 0.3 + priceScore * 0.2;

      return {
        ...zone,
        vsmart_score: Math.round(score),
        pricingDetails: pricing,
        dynamic_price: pricing.dynamicPrice,
      };
    });

    return scored.sort((a, b) => b.vsmart_score - a.vsmart_score)[0];
  }, [zones]);

  const activeRecommendation = recommended || fallbackRecommendation;

  // Search logic
  function handleSearch() {
    const search = searchText.trim().toLowerCase();
    if (!search) {
      setNoticeMessage("Please enter a parking location.");
      return;
    }

    const match = zones.find((z) => {
      const name = String(z.name || "").toLowerCase();
      const id = String(z.id || "").toLowerCase();
      return name.includes(search) || id === search;
    });

    if (!match) {
      setNoticeMessage(
        `No zone found matching "${searchText}". Available: Market Street, Central Market, City Mall`
      );
      return;
    }

    const pricing = getPricingDetails(match);
    const availabilityScore = Math.min(
      Number(match.available_slots || 0) * 2,
      100
    );
    const occupancyScore = 100 - Number(match.occupancy || 0);
    const priceScore = Math.max(0, 100 - pricing.dynamicPrice * 3);
    const score = Math.round(
      availabilityScore * 0.5 + occupancyScore * 0.3 + priceScore * 0.2
    );

    setRecommended({
      ...match,
      dynamic_price: pricing.dynamicPrice,
      pricingDetails: pricing,
      vsmart_score: score,
      demand: { level: pricing.demandLevel },
    });

    setNoticeMessage(`Found parking zone: ${match.name}`);

    setTimeout(() => {
      const elem = document.getElementById("ai-recommendation-section");
      if (elem) elem.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }

  // Find Nearest Parking via GPS
  function findNearestParking() {
    if (!zones.length) {
      setNoticeMessage("Parking network loading...");
      return;
    }

    const findUsingLocation = (userLat, userLng) => {
      function distance(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = ((lat2 - lat1) * Math.PI) / 180;
        const dLon = ((lon2 - lon1) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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
        .sort((a, b) => a.distance_km - b.distance_km)[0];

      if (!nearest) return;

      const pricing = getPricingDetails(nearest);
      const availabilityScore = Math.min(
        Number(nearest.available_slots || 0) * 2,
        100
      );
      const occupancyScore = 100 - Number(nearest.occupancy || 0);
      const priceScore = Math.max(0, 100 - pricing.dynamicPrice * 3);
      const vsmartScore = Math.round(
        availabilityScore * 0.5 + occupancyScore * 0.3 + priceScore * 0.2
      );

      setRecommended({
        ...nearest,
        vsmart_score: vsmartScore,
        dynamic_price: pricing.dynamicPrice,
        pricingDetails: pricing,
        demand: { level: pricing.demandLevel },
      });

      setNoticeMessage(
        `📍 Nearest Zone Calculated: ${nearest.name} (${nearest.distance_km.toFixed(
          2
        )} km away)`
      );

      setTimeout(() => {
        const elem = document.getElementById("ai-recommendation-section");
        if (elem) elem.scrollIntoView({ behavior: "smooth" });
      }, 100);
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => findUsingLocation(pos.coords.latitude, pos.coords.longitude),
        () => findUsingLocation(20.5937, 78.9629),
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      findUsingLocation(20.5937, 78.9629);
    }
  }

  // Reserve Parking - Opens Confirmation Modal
  function reserveParking(targetZone, customSlot) {
    const zoneToBook = targetZone || activeRecommendation || zones[0];
    if (!zoneToBook) return;

    const pricing = getPricingDetails(zoneToBook);
    const slotLetter = zoneToBook.id || "C";
    const slotNum = Math.floor(Math.random() * 35) + 1;
    const slotStr = customSlot || `${slotLetter}-${slotNum < 10 ? "0" + slotNum : slotNum}`;

    setBookingModalState({
      zone: zoneToBook.name,
      zoneObj: zoneToBook,
      slot: slotStr,
      duration: 1,
      basePrice: pricing.basePrice,
      dynamicPrice: pricing.dynamicPrice,
      pricingDetails: pricing,
      step: "confirm",
    });
  }

  // Handle Payment Proceed inside Modal
  function handleProceedToPayment() {
    if (!bookingModalState) return;

    setBookingModalState((prev) => ({ ...prev, step: "processing" }));

    setTimeout(() => {
      const activePass = {
        id: "VSM-" + Math.floor(1000 + Math.random() * 9000),
        zone: bookingModalState.zone,
        zoneObj: bookingModalState.zoneObj,
        slot: bookingModalState.slot,
        duration: bookingModalState.duration,
        price: bookingModalState.dynamicPrice,
        confirmedAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setReservation(activePass);

      // Append log entry
      setAiLogs((prev) => [
        {
          time: new Date().toLocaleTimeString(),
          type: "RESERVE",
          text: `Slot ${activePass.slot} reserved at ${activePass.zone} (Pass ${activePass.id})`,
        },
        ...prev,
      ]);

      setBookingModalState((prev) => ({
        ...prev,
        step: "success",
        pass: activePass,
      }));
    }, 1200);
  }

  // Traffic Simulator
  function simulateTraffic() {
    setTrafficMode(true);
    setZones((prev) =>
      prev.map((zone) => {
        const increase = Number(zone.occupancy) > 80 ? 5 : 15;
        const newOccupancy = Math.min(100, Number(zone.occupancy) + increase);
        const newAvailable = Math.max(
          0,
          Math.round(Number(zone.total_slots) * (1 - newOccupancy / 100))
        );
        const newOccupied = Number(zone.total_slots) - newAvailable;

        return {
          ...zone,
          occupancy: Number(newOccupancy.toFixed(1)),
          available_slots: newAvailable,
          occupied_slots: newOccupied,
        };
      })
    );

    setAiLogs((prev) => [
      {
        time: new Date().toLocaleTimeString(),
        type: "SURGE",
        text: "Traffic surge simulated! Citywide parking occupancy increased.",
      },
      ...prev,
    ]);

    setNoticeMessage("⚠️ Traffic surge simulated! Parking pressure updated across city.");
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
            <span>Intelligent Urban Parking Platform</span>
          </div>
        </div>

        <div className="mode-switch">
          <button
            className={mode === "citizen" ? "mode active" : "mode"}
            onClick={() => setMode("citizen")}
          >
            👤 Citizen View
          </button>
          <button
            className={mode === "authority" ? "mode active" : "mode"}
            onClick={() => setMode("authority")}
          >
            🏛️ Authority Control
          </button>
        </div>
      </header>

      {/* NOTIFICATION TOAST */}
      {noticeMessage && (
        <div className="notice-toast">
          <span>{noticeMessage}</span>
          <button onClick={() => setNoticeMessage(null)}>✕</button>
        </div>
      )}

      {/* CONFIRMED RESERVATION BAR (PERSISTENT ON TOP) */}
      {reservation && (
        <div className="active-reservation-bar">
          <div className="res-bar-left">
            <CheckCircle2 size={20} className="res-check" />
            <div>
              <strong>Active Reservation Pass: {reservation.zone}</strong>
              <span>
                Slot: <code>{reservation.slot}</code> | Duration: 1 hour | Total: ₹{reservation.price} (Confirmed at {reservation.confirmedAt})
              </span>
            </div>
          </div>
          <div className="res-bar-actions">
            <button
              className="res-nav-btn"
              onClick={() => {
                if (reservation.zoneObj) openNavigation(reservation.zoneObj);
                else alert(`Navigating to ${reservation.zone}`);
              }}
            >
              <Navigation size={15} /> Navigate to Slot
            </button>
            <button
              className="res-cancel-btn"
              onClick={() => {
                setReservation(null);
                setNoticeMessage("Reservation cancelled.");
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <main>
        {mode === "citizen" ? (
          <CitizenDashboard
            zones={filteredZones}
            allZones={zones}
            setZones={setZones}
            recommended={activeRecommendation}
            loading={loading}
            backendOnline={backendOnline}
            lastUpdated={lastUpdated}
            searchText={searchText}
            setSearchText={setSearchText}
            handleSearch={handleSearch}
            findNearestParking={findNearestParking}
            reserveParking={reserveParking}
            reservation={reservation}
            refresh={loadParkingData}
            trafficMode={trafficMode}
            simulateTraffic={simulateTraffic}
            setNoticeMessage={setNoticeMessage}
            activeFilter={activeFilter}
            setActiveFilter={setActiveFilter}
            selectedSlotZoneId={selectedSlotZoneId}
            setSelectedSlotZoneId={setSelectedSlotZoneId}
          />
        ) : (
          <AuthorityDashboard
            zones={zones}
            setZones={setZones}
            loading={loading}
            backendOnline={backendOnline}
            lastUpdated={lastUpdated}
            refresh={loadParkingData}
            trafficMode={trafficMode}
            simulateTraffic={simulateTraffic}
            setNoticeMessage={setNoticeMessage}
            aiLogs={aiLogs}
          />
        )}
      </main>

      {/* BOOKING & PAYMENT MODAL */}
      <BookingModal
        modalState={bookingModalState}
        onClose={() => setBookingModalState(null)}
        onProceedToPayment={handleProceedToPayment}
      />
    </div>
  );
}

/* =====================================================
   CITIZEN DASHBOARD
===================================================== */
function CitizenDashboard({
  zones,
  allZones,
  setZones,
  recommended,
  loading,
  backendOnline,
  lastUpdated,
  searchText,
  setSearchText,
  handleSearch,
  findNearestParking,
  reserveParking,
  refresh,
  trafficMode,
  simulateTraffic,
  setNoticeMessage,
  activeFilter,
  setActiveFilter,
  selectedSlotZoneId,
  setSelectedSlotZoneId,
}) {
  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="hero-label">SMART URBAN PARKING PLATFORM</div>
        <h2>
          Find parking before
          <span> congestion finds you.</span>
        </h2>
        <p>
          vSmart combines real-time CCTV computer vision, AI dynamic pricing, and slot reservation to guide drivers directly to open spaces.
        </p>

        {/* SEARCH BOX */}
        <div className="search-box">
          <Search size={21} />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSearch();
            }}
            placeholder="Search Market Street, Central Market, City Mall..."
          />
          <button onClick={handleSearch}>Find Parking</button>
        </div>

        {/* GPS BUTTON & FILTERS */}
        <div className="hero-action-row">
          <button onClick={findNearestParking} className="primary-button gps-btn">
            📍 Find Nearest Parking
          </button>
        </div>

        {/* FEATURE FILTERS */}
        <div className="filter-bar">
          <div className="filter-title">
            <Filter size={14} /> Filter:
          </div>
          <button
            className={`filter-chip ${activeFilter === "all" ? "active" : ""}`}
            onClick={() => setActiveFilter("all")}
          >
            All Zones
          </button>
          <button
            className={`filter-chip ${activeFilter === "ev" ? "active" : ""}`}
            onClick={() => setActiveFilter("ev")}
          >
            ⚡ EV Chargers (4+)
          </button>
          <button
            className={`filter-chip ${activeFilter === "low_cost" ? "active" : ""}`}
            onClick={() => setActiveFilter("low_cost")}
          >
            💰 Budget (≤ ₹20/hr)
          </button>
          <button
            className={`filter-chip ${activeFilter === "high_availability" ? "active" : ""}`}
            onClick={() => setActiveFilter("high_availability")}
          >
            🟢 Open Slots (15+)
          </button>
        </div>

        {/* SYSTEM STATUS */}
        <div className="system-mini-status">
          <div className="status-left">
            <span
              className={backendOnline ? "status-dot online" : "status-dot offline"}
            />
            {backendOnline
              ? "Live backend connected"
              : "vSmart AI Engine Operational (Demo Mode)"}
          </div>
          <div className="updated">
            <Clock3 size={14} />
            {lastUpdated ? `Updated ${lastUpdated}` : "Waiting..."}
          </div>
          <button className="refresh-button" onClick={refresh} title="Refresh data">
            <RefreshCw size={15} className={loading ? "spin" : ""} />
          </button>
        </div>
      </section>

      {/* AI RECOMMENDATION CARD */}
      {recommended && (
        <section id="ai-recommendation-section" className="recommendation">
          <div className="recommend-header">
            <div>
              <div className="ai-label">
                <Sparkles size={17} /> AI RECOMMENDATION
              </div>
              <h3>{recommended.name}</h3>
            </div>
            <div className="best-badge">
              <ShieldCheck size={16} /> Best Choice
            </div>
          </div>

          <div className="recommend-grid">
            <Info
              icon={<ParkingSquare />}
              label="Available Spaces"
              value={`${recommended.available_slots ?? 0} spaces`}
            />

            <Info
              icon={<Car />}
              label="Occupancy"
              value={`${recommended.occupancy ?? 0}%`}
            />

            <Info
              icon={<IndianRupee />}
              label="💰 Dynamic Price"
              value={`₹${recommended.dynamic_price ?? getPricingDetails(recommended).dynamicPrice}/hr`}
              subtext={`Base ₹${recommended.price_per_hour ?? 20}/hr ${
                getPricingDetails(recommended).isSurge
                  ? `(↑ ${getPricingDetails(recommended).surgePercent}% high demand)`
                  : getPricingDetails(recommended).isDiscount
                  ? `(↓ ${Math.abs(getPricingDetails(recommended).surgePercent)}% off-peak)`
                  : "(Standard rate)"
              }`}
            />

            <Info
              icon={<Zap />}
              label="EV Infrastructure"
              value={`${recommended.ev_slots ?? 4} Fast Chargers`}
            />

            <Info
              icon={<Sparkles />}
              label="vSmart Score"
              value={
                recommended.vsmart_score !== undefined
                  ? `${recommended.vsmart_score}/100`
                  : "92/100"
              }
            />

            {recommended.distance_km !== undefined && (
              <Info
                icon={<Navigation />}
                label="Distance"
                value={`${Number(recommended.distance_km).toFixed(2)} km`}
              />
            )}
          </div>

          <div className="recommend-actions">
            <button className="primary-button" onClick={() => reserveParking(recommended)}>
              <ParkingSquare size={18} /> Reserve Parking
            </button>

            <button className="secondary-button" onClick={() => openNavigation(recommended)}>
              <Navigation size={18} /> Navigate
            </button>
          </div>
        </section>
      )}

      {/* CCTV AI VISION MONITOR (SIMULATED CCTV SCREEN) */}
      <section className="cctv-wrapper">
        <CCTVMonitor zones={allZones} setZones={setZones} setNoticeMessage={setNoticeMessage} />
      </section>

      {/* DIGITAL TWIN SLOT GRID VISUALIZER */}
      <section className="digital-twin-wrapper" style={{ marginTop: "30px" }}>
        <DigitalTwinSlotGrid
          zones={allZones}
          selectedZoneId={selectedSlotZoneId}
          setSelectedZoneId={setSelectedSlotZoneId}
          reserveParking={reserveParking}
        />
      </section>

      {/* LIVE MAP */}
      <section className="map-card">
        <div className="map-header">
          <div>
            <h3>Live Parking Network Map</h3>
            <p>Real-time occupancy and GPS positioning</p>
          </div>
          <div className="live">
            <span></span> LIVE
          </div>
        </div>

        {zones.length > 0 ? (
          <ParkingMap zones={zones} onReserveZone={reserveParking} />
        ) : (
          <div className="map-loading">
            {loading ? "Loading parking network..." : "No zones available for selected filter"}
          </div>
        )}
      </section>

      {/* PARKING ZONES NETWORK */}
      <section className="zones-section">
        <div className="section-heading">
          <div>
            <span>PARKING NETWORK</span>
            <h3>Available Parking Zones ({zones.length})</h3>
          </div>
          <span>Monitored with AI Dynamic Pricing</span>
        </div>

        <div className="zone-grid">
          {zones.map((zone) => (
            <ParkingZone key={zone.id} zone={zone} reserveParking={reserveParking} />
          ))}
        </div>
      </section>

      {/* TRAFFIC SIMULATION */}
      <section className="recommendation" style={{ marginTop: "30px" }}>
        <div className="recommend-header">
          <div>
            <div className="ai-label">
              <AlertTriangle size={17} /> AI TRAFFIC PREDICTION
            </div>
            <h3>Traffic Surge Simulator</h3>
          </div>
        </div>
        <p>
          Simulate peak-hour traffic surge to observe vSmart's dynamic pricing and shortage prediction response.
        </p>

        <button onClick={simulateTraffic} className="primary-button">
          ⚡ Simulate Traffic Surge
        </button>

        {trafficMode && (
          <p style={{ marginTop: "12px", fontWeight: "600", color: "#f87171" }}>
            ⚠️ Traffic surge active! Zone occupancies updated and dynamic pricing adjusted.
          </p>
        )}
      </section>
    </>
  );
}

/* =====================================================
   AUTHORITY DASHBOARD
===================================================== */
function AuthorityDashboard({
  zones,
  setZones,
  loading,
  backendOnline,
  lastUpdated,
  refresh,
  trafficMode,
  simulateTraffic,
  setNoticeMessage,
  aiLogs,
}) {
  const totalSpaces = zones.reduce((sum, z) => sum + Number(z.total_slots || 0), 0);
  const occupied = zones.reduce((sum, z) => sum + Number(z.occupied_slots || 0), 0);
  const available = totalSpaces - occupied;
  const occupancy = totalSpaces ? Math.round((occupied / totalSpaces) * 100) : 0;
  const highDemandZones = zones.filter((z) => Number(z.occupancy) >= 85);

  const totalRevenue = zones.reduce((sum, z) => {
    const p = getPricingDetails(z);
    return sum + Number(z.occupied_slots || 0) * p.dynamicPrice;
  }, 0);

  return (
    <>
      <section className="authority-hero">
        <div>
          <div className="hero-label">CITY CONTROL CENTER</div>
          <h2>Parking Intelligence Dashboard</h2>
          <p>Monitor real-time occupancy, automated AI CCTV streams, and AI traffic predictions.</p>
        </div>

        <div className="system-status">
          <span></span>
          {backendOnline ? "System Operational" : "vSmart AI Engine Active"}
        </div>
      </section>

      {/* STATS */}
      <section className="stats-grid">
        <Stat label="Total Occupancy" value={`${occupancy}%`} icon={<Car />} trend="LIVE" />
        <Stat label="Available Spaces" value={available} icon={<ParkingSquare />} trend="LIVE" />
        <Stat label="Parking Revenue" value={`₹${totalRevenue.toLocaleString()}`} icon={<IndianRupee />} trend="DYNAMIC ESTIMATE" />
        <Stat
          label="High Demand Zones"
          value={highDemandZones.length}
          icon={<AlertTriangle />}
          trend={highDemandZones.length ? "Shortage Risk Alert" : "Normal"}
        />
      </section>

      {/* CCTV SURVEILLANCE PANEL FOR AUTHORITY */}
      <section className="cctv-wrapper" style={{ marginTop: "30px" }}>
        <CCTVMonitor zones={zones} setZones={setZones} setNoticeMessage={setNoticeMessage} />
      </section>

      {/* REALTIME AI TERMINAL LOG FEED */}
      <section className="panel log-feed-panel" style={{ marginTop: "30px" }}>
        <div className="panel-title">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Terminal size={20} style={{ color: "#3b9cff" }} />
            <div>
              <span>AI TELEMETRY STREAM</span>
              <h3 style={{ margin: 0 }}>Live AI Vision & Analytics Log</h3>
            </div>
          </div>
          <span className="live"><span></span> LIVE STREAM</span>
        </div>

        <div className="terminal-box">
          {aiLogs.map((log, idx) => (
            <div className="terminal-line" key={idx}>
              <span className="term-time">[{log.time}]</span>
              <span className={`term-tag ${log.type.toLowerCase()}`}>[{log.type}]</span>
              <span className="term-text">{log.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* PREDICTION & SIMULATOR GRID */}
      <section className="authority-grid">
        <div className="panel">
          <div className="panel-title">
            <div>
              <span>AI PREDICTION ENGINE</span>
              <h3>Demand & Shortage Forecast</h3>
            </div>
            <div className={highDemandZones.length ? "danger" : "safe-badge"}>
              <AlertTriangle size={16} />
              {highDemandZones.length ? "High Shortage Risk" : "Normal"}
            </div>
          </div>

          {highDemandZones.length > 0 ? (
            <>
              <div className="prediction">
                <div className="prediction-number">{highDemandZones[0].occupancy}%</div>
                <div>
                  <strong>{highDemandZones[0].name}</strong>
                  <p>
                    Parking shortage risk is high. vSmart AI predicts full occupancy within 15 minutes.
                  </p>
                </div>
              </div>
              <div className="progress">
                <div style={{ width: `${Math.min(100, Number(highDemandZones[0].occupancy))}%` }} />
              </div>
              <div className="prediction-footer">
                <span>Current Occupancy: {highDemandZones[0].occupancy}%</span>
                <strong>Recommendation: Reroute traffic → City Mall</strong>
              </div>
            </>
          ) : (
            <div className="prediction">
              <div className="prediction-number">{occupancy}%</div>
              <div>
                <strong>Network Stable</strong>
                <p>All monitored parking zones have healthy capacity.</p>
              </div>
            </div>
          )}
        </div>

        <TrafficSimulator zones={zones} refresh={refresh} />
      </section>

      {/* LIVE MONITORING ZONES */}
      <section className="zones-section">
        <div className="section-heading">
          <div>
            <span>MONITORING</span>
            <h3>Live Parking Zone Breakdown</h3>
          </div>
          <div className="live">
            <span></span> LIVE
          </div>
        </div>

        <div className="zone-grid">
          {zones.map((zone) => (
            <ParkingZone key={zone.id} zone={zone} />
          ))}
        </div>
      </section>
    </>
  );
}

/* =====================================================
   DIGITAL TWIN 2D SLOT GRID VISUALIZER
===================================================== */
function DigitalTwinSlotGrid({ zones, selectedZoneId, setSelectedZoneId, reserveParking }) {
  const activeZone = zones.find((z) => z.id === selectedZoneId) || zones[0] || DEMO_ZONES[0];

  // Generate 12 slots for visual demo
  const slots = useMemo(() => {
    const list = [];
    const prefix = activeZone.id || "C";
    const occupiedCount = Math.min(12, Math.round(((activeZone.occupancy || 50) / 100) * 12));

    for (let i = 1; i <= 12; i++) {
      const isEv = i === 1 || i === 2;
      const isOccupied = i <= occupiedCount && !isEv;
      const slotCode = `${prefix}-${i < 10 ? "0" + i : i}`;

      list.push({
        id: slotCode,
        isOccupied,
        isEv,
        carPlate: isOccupied ? `KA-01-${1000 + i * 42}` : null,
      });
    }
    return list;
  }, [activeZone]);

  return (
    <div className="digital-twin-panel">
      <div className="twin-header">
        <div className="twin-title">
          <Grid size={22} style={{ color: "#3b9cff" }} />
          <div>
            <h3>DIGITAL TWIN — Live 2D Slot Visualizer</h3>
            <span>Select exact parking bay to reserve</span>
          </div>
        </div>

        <div className="twin-selector">
          {zones.map((z) => (
            <button
              key={z.id}
              className={`cctv-tab ${selectedZoneId === z.id ? "active" : ""}`}
              onClick={() => setSelectedZoneId(z.id)}
            >
              {z.name} ({z.available_slots} free)
            </button>
          ))}
        </div>
      </div>

      <div className="slot-grid-layout">
        {slots.map((slot) => (
          <div
            key={slot.id}
            className={`slot-card ${slot.isOccupied ? "occupied" : slot.isEv ? "ev" : "available"}`}
            onClick={() => {
              if (!slot.isOccupied) {
                reserveParking(activeZone, slot.id);
              }
            }}
          >
            <div className="slot-head">
              <span className="slot-code">{slot.id}</span>
              {slot.isEv && <Zap size={13} className="ev-icon" />}
            </div>

            <div className="slot-icon-area">
              {slot.isOccupied ? (
                <div className="car-occupied">
                  <Car size={26} />
                  <span className="plate-tag">{slot.carPlate}</span>
                </div>
              ) : (
                <div className="slot-free-btn">
                  <span>FREE</span>
                  <small>Book</small>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="twin-legend">
        <span className="legend-item"><span className="dot green"></span> Open Slot</span>
        <span className="legend-item"><span className="dot yellow"></span> EV Charging Bay</span>
        <span className="legend-item"><span className="dot red"></span> Occupied (AI Detected)</span>
      </div>
    </div>
  );
}

/* =====================================================
   CCTV AI VISION MONITOR PANEL
===================================================== */
function CCTVMonitor({ zones, setZones, setNoticeMessage }) {
  const [selectedZoneId, setSelectedZoneId] = useState("B");
  const activeZone = zones.find((z) => z.id === selectedZoneId) || zones[0] || DEMO_ZONES[0];

  const occupied =
    activeZone.occupied_slots ??
    Math.round(((activeZone.occupancy || 0) / 100) * (activeZone.total_slots || 50));
  const total = activeZone.total_slots || 50;
  const free = Math.max(0, total - occupied);

  const highDemandZone =
    zones.find((z) => Number(z.occupancy) >= 85) ||
    zones.find((z) => z.id === "B") ||
    DEMO_ZONES[1];

  function handleReroute() {
    setZones((prev) =>
      prev.map((z) => {
        if (z.id === "B") {
          const newOcc = Math.max(15, (z.occupied_slots || 37) - 8);
          const pct = Number(((newOcc / (z.total_slots || 40)) * 100).toFixed(1));
          return {
            ...z,
            occupied_slots: newOcc,
            available_slots: (z.total_slots || 40) - newOcc,
            occupancy: pct,
          };
        }
        if (z.id === "C") {
          const newOcc = Math.min((z.total_slots || 60) - 2, (z.occupied_slots || 25) + 8);
          const pct = Number(((newOcc / (z.total_slots || 60)) * 100).toFixed(1));
          return {
            ...z,
            occupied_slots: newOcc,
            available_slots: (z.total_slots || 60) - newOcc,
            occupancy: pct,
          };
        }
        return z;
      })
    );

    if (setNoticeMessage) {
      setNoticeMessage("🔀 AI Dynamic Reroute Executed! 8 vehicles redirected from Central Market → City Mall.");
    }
  }

  return (
    <div className="cctv-panel">
      <div className="cctv-header">
        <div className="cctv-title">
          <Video className="cctv-icon" size={22} />
          <div>
            <h3>🤖 AI VISION MONITOR</h3>
            <span>Simulated CCTV Computer Vision Stream</span>
          </div>
        </div>

        <div className="cctv-selector">
          {zones.map((z) => (
            <button
              key={z.id}
              className={`cctv-tab ${selectedZoneId === z.id ? "active" : ""}`}
              onClick={() => setSelectedZoneId(z.id)}
            >
              CAM #{z.id} ({z.name})
            </button>
          ))}
        </div>
      </div>

      {/* SIMULATED CAMERA SCREEN */}
      <div className="cctv-screen">
        <div className="cctv-overlay-top">
          <div className="cctv-rec-badge">
            <span className="rec-dot"></span> REC
          </div>
          <div className="cctv-cam-info">
            CCTV — {activeZone.name.toUpperCase()}
          </div>
          <div className="cctv-fps">30 FPS | AI CONFIDENCE: 94%</div>
        </div>

        {/* SCANNING & BOUNDING BOX VIEWPORT */}
        <div className="cctv-viewport">
          <div className="cctv-scan-bar"></div>

          <div className="ai-detected-vehicles">
            <div className="ai-box car-1">
              <div className="ai-tag">AI 94% CAR</div>
              <Car size={34} />
              <span className="plate">KA-01-EV-4092</span>
            </div>

            <div className="ai-box car-2">
              <div className="ai-tag">AI 96% SUV</div>
              <Car size={34} />
              <span className="plate">MH-12-PA-8821</span>
            </div>

            <div className="ai-box car-3">
              <div className="ai-tag">AI 92% CAR</div>
              <Car size={34} />
              <span className="plate">DL-03-CB-1102</span>
            </div>

            <div className="ai-box slot-free">
              <div className="ai-tag free">AI 98% FREE SLOT</div>
              <ParkingSquare size={30} />
              <span className="plate">SLOT #{activeZone.id}-24</span>
            </div>
          </div>
        </div>

        {/* METRICS HUD */}
        <div className="cctv-metrics">
          <div className="cctv-metric-item">
            <span>Vehicles detected</span>
            <strong>{occupied}</strong>
          </div>

          <div className="cctv-metric-item">
            <span>Occupied spaces</span>
            <strong>{occupied}</strong>
          </div>

          <div className="cctv-metric-item">
            <span>Free spaces</span>
            <strong>{free}</strong>
          </div>

          <div className="cctv-metric-item">
            <span>🟢 AI confidence</span>
            <strong>94%</strong>
          </div>

          <div className="cctv-metric-item">
            <span>STATUS</span>
            <strong className={activeZone.occupancy >= 85 ? "status-warning" : "status-normal"}>
              {activeZone.occupancy >= 85 ? "HIGH DEMAND" : "NORMAL"}
            </strong>
          </div>
        </div>
      </div>

      {/* AI PARKING ALERT CARD */}
      <div className="ai-parking-alert">
        <div className="alert-header">
          <div className="alert-icon-wrap">
            <AlertTriangle className="alert-icon" size={20} />
          </div>
          <div>
            <h4>🚨 AI PARKING ALERT</h4>
            <strong className="alert-zone-name">{highDemandZone.name}</strong>
          </div>
          <span className="alert-badge">Occupancy: {highDemandZone.occupancy}%</span>
        </div>

        <p className="alert-body">
          Parking shortage predicted within 15 minutes.
          <br />
          <strong>Recommendation:</strong> Redirect incoming vehicles → <span>City Mall</span>
        </p>

        <button className="reroute-btn" onClick={handleReroute}>
          🔀 Redirect vehicles → City Mall
        </button>
      </div>
    </div>
  );
}

/* =====================================================
   BOOKING & PAYMENT CONFIRMATION MODAL
===================================================== */
function BookingModal({ modalState, onClose, onProceedToPayment }) {
  if (!modalState) return null;

  const {
    zone,
    slot,
    duration,
    dynamicPrice,
    basePrice,
    pricingDetails,
    step,
    pass,
  } = modalState;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {step === "confirm" && (
          <>
            <div className="modal-header">
              <div className="ai-label">
                <ShieldCheck size={18} /> PARKING SLOT CONFIRMATION
              </div>
              <button className="modal-close" onClick={onClose}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <h3>{zone}</h3>
              <p className="modal-subtitle">Instant vSmart AI Parking Reservation</p>

              <div className="modal-info-grid">
                <div className="modal-info-item">
                  <span>Slot</span>
                  <strong>{slot}</strong>
                </div>

                <div className="modal-info-item">
                  <span>Duration</span>
                  <strong>{duration} hour</strong>
                </div>

                <div className="modal-info-item highlight">
                  <span>Price</span>
                  <strong>₹{dynamicPrice}</strong>
                  <small>Base: ₹{basePrice}/hr</small>
                </div>
              </div>

              {pricingDetails && pricingDetails.isSurge && (
                <div className="price-badge-notice surge">
                  <TrendingUp size={14} /> ↑ {pricingDetails.surgePercent}% due to high demand
                </div>
              )}

              {pricingDetails && pricingDetails.isDiscount && (
                <div className="price-badge-notice discount">
                  <TrendingDown size={14} /> ↓ {Math.abs(pricingDetails.surgePercent)}% off-peak discount applied
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button className="secondary-button" onClick={onClose}>
                Cancel
              </button>
              <button className="primary-button" onClick={onProceedToPayment}>
                Proceed to Payment →
              </button>
            </div>
          </>
        )}

        {step === "processing" && (
          <div className="modal-processing">
            <RefreshCw size={38} className="spin processing-spin" />
            <h4>Processing vSmart Payment...</h4>
            <p>
              Reserving slot <strong>{slot}</strong> at {zone}
            </p>
            <div className="processing-amount">₹{dynamicPrice}</div>
          </div>
        )}

        {step === "success" && (
          <>
            <div className="modal-header success">
              <div className="success-badge">
                <CheckCircle2 size={20} /> Payment Successful
              </div>
              <button className="modal-close" onClick={onClose}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body success-body">
              <div className="success-icon-wrap">
                <ShieldCheck size={42} />
              </div>
              <h2>✓ PARKING RESERVED</h2>
              <p className="success-zone">{zone}</p>

              <div className="pass-card">
                <div className="pass-row">
                  <span>Parking Zone</span>
                  <strong>{zone}</strong>
                </div>
                <div className="pass-row">
                  <span>Assigned Slot</span>
                  <strong>{slot}</strong>
                </div>
                <div className="pass-row">
                  <span>Duration</span>
                  <strong>{duration} hour</strong>
                </div>
                <div className="pass-row">
                  <span>Amount Paid</span>
                  <strong>₹{dynamicPrice}</strong>
                </div>
                <div className="pass-row">
                  <span>Pass Reference</span>
                  <code>{pass?.id || "#VSM-9842"}</code>
                </div>

                <div className="qr-simulation">
                  <div className="qr-box">
                    ■ □ ■ ■ □ ■<br />
                    □ ■ □ □ ■ □<br />
                    ■ ■ □ ■ ■ ■
                  </div>
                  <span>SCAN FOR ENTRY BARRIER</span>
                </div>
              </div>
            </div>

            <div className="modal-actions">
              <button className="secondary-button" onClick={onClose}>
                Close
              </button>
              <button
                className="primary-button"
                onClick={() => {
                  if (pass?.zoneObj) openNavigation(pass.zoneObj);
                  else alert(`Navigating to ${zone} - Slot ${slot}`);
                  onClose();
                }}
              >
                <Navigation size={18} /> Navigate
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* =====================================================
   PARKING ZONE CARD
===================================================== */
function ParkingZone({ zone, reserveParking }) {
  const pricing = getPricingDetails(zone);
  const level = pricing.demandLevel.toLowerCase();

  return (
    <div className="parking-zone">
      <div className="zone-top">
        <div>
          <div className="zone-icon">
            <ParkingSquare size={19} />
          </div>
          <h4>{zone.name}</h4>
        </div>
        <span className={`status ${level}`}>{pricing.demandLevel} DEMAND</span>
      </div>

      <div className="occupancy">
        <div>
          <span>Occupancy</span>
          <strong>{zone.occupancy}%</strong>
        </div>
        <div className="bar">
          <div
            className={`bar-fill ${level}`}
            style={{ width: `${Math.min(100, Number(zone.occupancy || 0))}%` }}
          />
        </div>
      </div>

      {/* DYNAMIC PRICING DISPLAY */}
      <div className="dynamic-price-box">
        <div className="price-header">
          <span className="price-label">💰 Dynamic Price</span>
          {pricing.isSurge && (
            <span className="surge-tag danger">
              <TrendingUp size={11} /> ↑ {pricing.surgePercent}% high demand
            </span>
          )}
          {pricing.isDiscount && (
            <span className="surge-tag success">
              <TrendingDown size={11} /> ↓ {Math.abs(pricing.surgePercent)}% low demand
            </span>
          )}
          {!pricing.isSurge && !pricing.isDiscount && (
            <span className="surge-tag normal">Standard</span>
          )}
        </div>

        <div className="price-display">
          <span className="dynamic-amount">
            ₹{pricing.dynamicPrice}
            <small>/hr</small>
          </span>
          <span className="base-comparison">Base Price ₹{pricing.basePrice}/hr</span>
        </div>
      </div>

      <div className="zone-bottom">
        <div>
          <span>Available</span>
          <strong>{zone.available_slots} spaces</strong>
        </div>
        {reserveParking && (
          <button className="zone-reserve-btn" onClick={() => reserveParking(zone)}>
            Reserve Slot
          </button>
        )}
      </div>
    </div>
  );
}

/* =====================================================
   TRAFFIC SIMULATOR
===================================================== */
function TrafficSimulator({ zones, refresh }) {
  const [simulation, setSimulation] = useState(false);
  const [simulatedZones, setSimulatedZones] = useState([]);

  function runSimulation() {
    if (!zones.length) return;

    const result = zones.map((zone) => {
      const increase = Math.floor(Math.random() * 15) + 8;
      const newOccupancy = Math.min(100, Number(zone.occupancy) + increase);
      const newAvailable = Math.max(
        0,
        Number(zone.total_slots) -
          Math.round((Number(zone.total_slots) * newOccupancy) / 100)
      );

      return {
        ...zone,
        simulatedOccupancy: Number(newOccupancy.toFixed(1)),
        simulatedAvailable: newAvailable,
      };
    });

    setSimulatedZones(result);
    setSimulation(true);
  }

  return (
    <div className="panel simulation">
      <span>AI SIMULATION</span>
      <h3>Traffic Surge Simulator</h3>

      {!simulation ? (
        <>
          <p>
            Simulate increased vehicle arrivals and observe how vSmart predicts parking pressure in real-time.
          </p>
          <button onClick={runSimulation}>⚡ Run 30-Minute Simulation</button>
        </>
      ) : (
        <>
          <div className="simulation-result">
            <strong>⚠️ Traffic surge detected</strong>
            <p>Predicted parking pressure after 30 minutes:</p>

            {simulatedZones.map((zone) => (
              <div className="simulation-row" key={zone.id}>
                <span>{zone.name}</span>
                <strong>{zone.simulatedOccupancy}%</strong>
              </div>
            ))}
          </div>

          <button
            onClick={() => {
              setSimulation(false);
              setSimulatedZones([]);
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
   HELPER COMPONENTS & UTILS
===================================================== */
function Info({ icon, label, value, subtext }) {
  return (
    <div className="info-card">
      <div className="info-icon">{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        {subtext && <small className="info-subtext">{subtext}</small>}
      </div>
    </div>
  );
}

function Stat({ label, value, icon, trend }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{trend}</small>
    </div>
  );
}

function openNavigation(zone) {
  if (zone.latitude === undefined || zone.longitude === undefined) {
    alert("Navigation coordinates are not available.");
    return;
  }
  const url = `https://www.google.com/maps/dir/?api=1&destination=${zone.latitude},${zone.longitude}`;
  window.open(url, "_blank");
}

export default App;