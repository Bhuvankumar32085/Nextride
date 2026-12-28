"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { fetchOsrmRoute, haversineMeters, LatLngPoint } from "@/lib/geo";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { io } from "socket.io-client";
import {
  ShieldCheck,
  Sun,
  Moon,
  Phone,
  MapPin,
  Navigation,
  Compass,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";

interface PublicTrackData {
  booking: {
    _id: string;
    bookingStatus: string;
    pickupAddress: string;
    dropAddress: string;
    pickupLocation?: { coordinates: [number, number] };
    dropLocation?: { coordinates: [number, number] };
    driverMobileNumber?: string;
    updatedAt?: string;
  };
  passenger: {
    name: string;
    location?: { coordinates?: [number, number] } | null;
  };
  driver: {
    name: string;
    image?: string | null;
    location?: { coordinates?: [number, number] } | null;
  };
}

interface LatLng {
  lat: number;
  lng: number;
}

const pickupIcon = L.divIcon({
  html: `<div class="w-4 h-4 bg-green-500 rounded-full border-2 border-white shadow-lg"></div>`,
  className: "",
});

const dropIcon = L.divIcon({
  html: `<div class="w-4 h-4 bg-red-500 rounded-full border-2 border-white shadow-lg"></div>`,
  className: "",
});

const passengerLiveIcon = L.divIcon({
  html: `
    <div class="relative">
      <div class="absolute w-10 h-10 bg-cyan-400 rounded-full animate-ping opacity-40 -left-1 -top-1"></div>
      <div class="relative w-8 h-8 bg-cyan-500 border-2 border-white rounded-full flex items-center justify-center shadow-xl text-sm">
        📍
      </div>
    </div>
  `,
  className: "",
});

const driverLiveIcon = L.divIcon({
  html: `
    <div class="relative">
      <div class="w-9 h-9 bg-slate-900 border-2 border-blue-500 rounded-2xl flex items-center justify-center shadow-xl text-lg">
        🚖
      </div>
    </div>
  `,
  className: "",
});

function MapRecenter({ target }: { target: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.panTo([target.lat, target.lng], { animate: true });
    }
  }, [map, target]);
  return null;
}

export default function PublicLiveTrack({ token }: { token: string }) {
  const [data, setData] = useState<PublicTrackData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mapTheme, setMapTheme] = useState<"dark" | "light">("dark");

  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [driverLocation, setDriverLocation] = useState<LatLng | null>(null);
  const [bookingStatus, setBookingStatus] = useState<string>("");
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const bookingApiBase =
    process.env.NEXT_PUBLIC_BOOKING_API ||
    "http://localhost:5005/api/v1/booking";
  const realtimeUrl =
    process.env.NEXT_PUBLIC_REALTIME_URL || "http://localhost:5004";

  useEffect(() => {
    let active = true;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const fetchTrackData = async () => {
      try {
        const res = await fetch(`${bookingApiBase}/public/track/${token}`);
        const json = await res.json();

        if (!res.ok || !json?.success) {
          if (active) {
            setError(json?.message || "Invalid or expired tracking link");
            setLoading(false);
          }
          return;
        }

        if (!active) return;
        const payload: PublicTrackData = json.data;
        setData(payload);
        setBookingStatus(payload.booking.bookingStatus);

        const ended =
          payload.booking.bookingStatus === "completed" ||
          payload.booking.bookingStatus === "cancelled" ||
          payload.booking.bookingStatus === "rejected" ||
          payload.booking.bookingStatus === "expired";

        if (ended && intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }

        const pCoords = payload.passenger?.location?.coordinates;
        if (Array.isArray(pCoords) && pCoords.length === 2) {
          setUserLocation({ lat: pCoords[1], lng: pCoords[0] });
        }

        const dCoords = payload.driver?.location?.coordinates;
        if (Array.isArray(dCoords) && dCoords.length === 2) {
          setDriverLocation({ lat: dCoords[1], lng: dCoords[0] });
        }

        setLastUpdated(new Date().toLocaleTimeString());
        setLoading(false);
      } catch {
        if (active) {
          setError("Unable to load live ride location");
          setLoading(false);
        }
      }
    };

    fetchTrackData();
    intervalId = setInterval(fetchTrackData, 10000);

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
    };
  }, [bookingApiBase, token]);

  useEffect(() => {
    const bookingId = data?.booking?._id;
    if (!bookingId) return;

    const trackSocket = io(`${realtimeUrl}/track`, {
      transports: ["websocket", "polling"],
    });

    trackSocket.on("connect", () => {
      trackSocket.emit("JOIN_TRACK_ROOM", { bookingId, token });
    });

    trackSocket.on(
      "TRACK_USER_LOCATION",
      (loc: { latitude?: number; longitude?: number }) => {
        if (typeof loc.latitude === "number" && typeof loc.longitude === "number") {
          setUserLocation({ lat: loc.latitude, lng: loc.longitude });
          setLastUpdated(new Date().toLocaleTimeString());
        }
      },
    );

    trackSocket.on(
      "TRACK_PARTNER_LOCATION",
      (loc: { latitude?: number; longitude?: number }) => {
        if (typeof loc.latitude === "number" && typeof loc.longitude === "number") {
          setDriverLocation({ lat: loc.latitude, lng: loc.longitude });
          setLastUpdated(new Date().toLocaleTimeString());
        }
      },
    );

    trackSocket.on("TRACK_RIDE_STATUS", (statusData: { bookingStatus?: string }) => {
      if (statusData.bookingStatus) {
        setBookingStatus(statusData.bookingStatus);
      }
    });

    return () => {
      trackSocket.disconnect();
    };
  }, [data?.booking?._id, realtimeUrl]);

  const pLat = data?.booking.pickupLocation?.coordinates?.[1] ?? 28.6139;
  const pLon = data?.booking.pickupLocation?.coordinates?.[0] ?? 77.209;
  const dLat = data?.booking.dropLocation?.coordinates?.[1] ?? 28.6139;
  const dLon = data?.booking.dropLocation?.coordinates?.[0] ?? 77.209;

  const liveFocus = useMemo(
    () => userLocation || driverLocation || { lat: pLat, lng: pLon },
    [userLocation, driverLocation, pLat, pLon],
  );

  const lastRouteOriginRef = useRef<{
    point: LatLngPoint;
    fetchedAt: number;
  } | null>(null);

  useEffect(() => {
    if (!data) return;
    const prev = lastRouteOriginRef.current;
    const now = Date.now();
    if (
      prev &&
      haversineMeters(prev.point, liveFocus) < 120 &&
      now - prev.fetchedAt < 15000
    ) {
      return;
    }

    const controller = new AbortController();
    lastRouteOriginRef.current = { point: liveFocus, fetchedAt: now };

    fetchOsrmRoute(liveFocus, { lat: dLat, lng: dLon }, controller.signal)
      .then((coords) => {
        if (coords) setRouteGeometry(coords);
      })
      .catch(() => {
        // Non-fatal if OSRM fails
      });

    return () => controller.abort();
  }, [data, liveFocus, dLat, dLon]);

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
        <p className="text-sm text-slate-400 font-mono">
          Connecting to live ride radar...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex items-center justify-center p-6 text-white">
        <div className="max-w-md w-full rounded-3xl border border-red-500/20 bg-slate-900/70 p-8 text-center space-y-3">
          <XCircle className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold">Tracking Unavailable</h1>
          <p className="text-sm text-slate-400">
            {error || "This live tracking link is invalid or expired."}
          </p>
        </div>
      </div>
    );
  }

  const isRideEnded =
    bookingStatus === "completed" ||
    bookingStatus === "cancelled" ||
    bookingStatus === "rejected" ||
    bookingStatus === "expired";

  return (
    <div
      className={`relative h-screen w-full overflow-hidden ${
        mapTheme === "dark"
          ? "bg-slate-950 text-white"
          : "bg-slate-100 text-slate-900"
      }`}
    >
      <div className="absolute inset-0 z-0">
        <MapContainer
          center={[liveFocus.lat, liveFocus.lng]}
          zoom={14}
          className={`h-full w-full ${mapTheme === "dark" ? "dark-osm-map" : ""}`}
          zoomControl={false}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={19}
          />
          <MapRecenter target={userLocation || driverLocation} />

          <Marker position={[pLat, pLon]} icon={pickupIcon} />
          <Marker position={[dLat, dLon]} icon={dropIcon} />

          {!isRideEnded && userLocation && (
            <Marker
              position={[userLocation.lat, userLocation.lng]}
              icon={passengerLiveIcon}
            />
          )}

          {!isRideEnded && driverLocation && (
            <Marker
              position={[driverLocation.lat, driverLocation.lng]}
              icon={driverLiveIcon}
            />
          )}

          {routeGeometry.length > 0 && (
            <Polyline
              positions={routeGeometry}
              pathOptions={{
                color: mapTheme === "dark" ? "#38bdf8" : "#2563eb",
                weight: 5,
                opacity: 0.85,
              }}
            />
          )}
        </MapContainer>
      </div>

      {/* Top Header */}
      <div className="absolute left-3 right-3 top-3 lg:left-5 lg:right-5 lg:top-5 z-[1000] flex justify-between items-center pointer-events-none">
        <div
          className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 backdrop-blur-xl shadow-xl text-xs font-bold ${
            mapTheme === "dark"
              ? "border-white/10 bg-black/60 text-white"
              : "border-slate-300 bg-white/90 text-slate-900"
          }`}
        >
          <Compass
            size={15}
            className={isRideEnded ? "text-emerald-400" : "text-cyan-400 animate-spin"}
            style={!isRideEnded ? { animationDuration: "6s" } : undefined}
          />
          <span>
            {isRideEnded
              ? `Ride ${bookingStatus}`
              : `Live Family Safety Tracking • ${data.passenger.name}`}
          </span>
        </div>

        <button
          onClick={() =>
            setMapTheme((prev) => (prev === "dark" ? "light" : "dark"))
          }
          className={`pointer-events-auto w-11 h-11 rounded-full border flex items-center justify-center backdrop-blur-xl shadow-xl ${
            mapTheme === "dark"
              ? "border-white/10 bg-black/60 text-yellow-400 hover:bg-black/80"
              : "border-slate-300 bg-white/90 text-slate-800 hover:bg-white"
          }`}
        >
          {mapTheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      {/* Bottom / Side Info Card */}
      <div
        className={`absolute bottom-3 left-3 right-3 lg:top-20 lg:bottom-auto lg:left-auto lg:right-5 z-[1000] lg:w-[390px] rounded-3xl border backdrop-blur-2xl shadow-2xl p-5 space-y-4 ${
          mapTheme === "dark"
            ? "border-white/10 bg-slate-950/85 text-white"
            : "border-slate-200 bg-white/95 text-slate-900"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 font-bold">
                NextRide Safety Link
              </p>
              <h2 className="text-base font-black capitalize">
                {data.passenger.name}&apos;s Ride
              </h2>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-[10px] font-mono font-black uppercase ${
              isRideEnded
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30"
            }`}
          >
            {bookingStatus}
          </span>
        </div>

        {isRideEnded ? (
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3.5 flex items-center gap-3 text-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <p>
              This ride has ended ({bookingStatus}). Live GPS sharing is now
              closed.
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              {userLocation
                ? "Passenger GPS Live"
                : driverLocation
                  ? "Partner GPS Live"
                  : "Waiting for GPS signal..."}
            </span>
            {lastUpdated && (
              <span className="flex items-center gap-1">
                <Clock size={11} /> {lastUpdated}
              </span>
            )}
          </div>
        )}

        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
            mapTheme === "dark"
              ? "border-white/10 bg-white/[0.03]"
              : "border-slate-200 bg-slate-50"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={data.driver.image || "https://i.pravatar.cc/150?img=12"}
              alt={data.driver.name}
              className="w-10 h-10 rounded-full object-cover border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase text-slate-400">
                Assigned Partner
              </p>
              <p className="text-sm font-bold capitalize truncate">
                {data.driver.name}
              </p>
            </div>
          </div>

          {data.booking.driverMobileNumber && (
            <a
              href={`tel:${data.booking.driverMobileNumber}`}
              className="p-2.5 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 hover:bg-blue-500 hover:text-white transition-colors shrink-0"
              title="Call Partner"
            >
              <Phone size={15} />
            </a>
          )}
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-start gap-2.5">
            <MapPin size={15} className="text-green-400 shrink-0 mt-0.5" />
            <p className="line-clamp-2 opacity-90">{data.booking.pickupAddress}</p>
          </div>
          <div className="flex items-start gap-2.5">
            <Navigation size={15} className="text-red-400 shrink-0 mt-0.5" />
            <p className="line-clamp-2 opacity-90">{data.booking.dropAddress}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
