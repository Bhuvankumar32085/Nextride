"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

export interface MapPoint {
  lat: number;
  lng: number;
}

export interface LeafletRideMapProps {
  center: [number, number];
  zoom?: number;
  zoomControl?: boolean;
  mapTheme: "dark" | "light";
  pickup: [number, number];
  drop: [number, number];
  driver?: { lat: number; lng: number; emoji?: string } | null;
  passenger?: MapPoint | null;
  recenterTarget?: MapPoint | null;
  route?: [number, number][];
  routeColor?: string;
  routeWeight?: number;
  routeOpacity?: number;
  routeClassName?: string;
}

const pickupIcon = L.divIcon({
  html: `
    <div class="relative">
      <div class="absolute w-8 h-8 bg-green-500 rounded-full animate-ping opacity-40 -left-1.5 -top-1.5"></div>
      <div class="relative w-5 h-5 bg-green-500 rounded-full border-2 border-white shadow-lg"></div>
    </div>
  `,
  className: "",
});

const dropIcon = L.divIcon({
  html: `
    <div class="relative">
      <div class="absolute w-8 h-8 bg-red-500 rounded-full animate-ping opacity-40 -left-1.5 -top-1.5"></div>
      <div class="relative w-5 h-5 bg-red-500 rounded-full border-2 border-white shadow-lg"></div>
    </div>
  `,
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

const createDriverIcon = (emoji: string) =>
  L.divIcon({
    html: `
      <div class="relative transform transition-transform duration-1000">
        <div class="w-9 h-9 bg-slate-900 border-2 border-blue-500 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-500/20 text-xl">
          ${emoji}
        </div>
        <div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-blue-500 rounded-full animate-ping"></div>
      </div>
    `,
    className: "",
  });

const driverTaxiIcon = createDriverIcon("🚖");
const driverCarIcon = createDriverIcon("🚘");

function MapRecenter({ target }: { target?: MapPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.panTo([target.lat, target.lng], { animate: true });
    }
  }, [map, target]);
  return null;
}

export default function LeafletRideMap({
  center,
  zoom = 13,
  zoomControl = true,
  mapTheme,
  pickup,
  drop,
  driver,
  passenger,
  recenterTarget,
  route = [],
  routeColor,
  routeWeight = 6,
  routeOpacity = 0.9,
  routeClassName,
}: LeafletRideMapProps) {
  const driverIcon = driver?.emoji === "🚘" ? driverCarIcon : driverTaxiIcon;
  const resolvedRouteColor =
    routeColor || (mapTheme === "dark" ? "#3b82f6" : "#2563eb");

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      className={`h-full w-full ${mapTheme === "dark" ? "dark-osm-map" : ""}`}
      zoomControl={zoomControl}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />

      {recenterTarget !== undefined && (
        <MapRecenter target={recenterTarget} />
      )}

      <Marker position={pickup} icon={pickupIcon} />
      <Marker position={drop} icon={dropIcon} />

      {passenger && (
        <Marker
          position={[passenger.lat, passenger.lng]}
          icon={passengerLiveIcon}
        />
      )}

      {driver && (
        <Marker position={[driver.lat, driver.lng]} icon={driverIcon} />
      )}

      {route.length > 0 && (
        <Polyline
          positions={route}
          pathOptions={{
            color: resolvedRouteColor,
            weight: routeWeight,
            opacity: routeOpacity,
            className: routeClassName,
          }}
        />
      )}
    </MapContainer>
  );
}
