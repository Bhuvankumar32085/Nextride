import { NextRequest, NextResponse } from "next/server";

interface NominatimAddress {
  road?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  state_district?: string;
  state?: string;
  country?: string;
  postcode?: string;
}

interface NominatimResult {
  osm_id?: number;
  place_id: number;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
}

function mapNominatimToFeatures(items: NominatimResult[]) {
  return items.map((item) => {
    const addr = item.address || {};
    const fallbackName = item.display_name?.split(",")[0]?.trim() || "Unknown";

    return {
      type: "Feature",
      properties: {
        osm_id: item.osm_id || item.place_id,
        name: item.name || fallbackName,
        street: addr.road || addr.suburb,
        city: addr.city || addr.town || addr.village || addr.state_district,
        state: addr.state,
        country: addr.country,
        postcode: addr.postcode,
      },
      geometry: {
        type: "Point",
        coordinates: [Number(item.lon), Number(item.lat)],
      },
    };
  });
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!query) {
    return NextResponse.json({ features: [] });
  }

  // Try Photon first with a short timeout; fall back to Nominatim if Photon times out or fails
  try {
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5`,
      {
        signal: AbortSignal.timeout(2500),
        headers: { Accept: "application/json" },
      },
    );

    if (photonRes.ok) {
      const data = await photonRes.json();
      if (Array.isArray(data?.features) && data.features.length > 0) {
        return NextResponse.json({ features: data.features });
      }
    }
  } catch {
    // Photon is unreachable/timed out; proceed to Nominatim fallback
  }

  try {
    const nominatimRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&q=${encodeURIComponent(query)}&limit=5`,
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          Accept: "application/json",
          "Accept-Language": "en",
          "User-Agent": "NextRide/1.0",
        },
      },
    );

    if (!nominatimRes.ok) {
      return NextResponse.json({ features: [] }, { status: 502 });
    }

    const items: NominatimResult[] = await nominatimRes.json();
    return NextResponse.json({ features: mapNominatimToFeatures(items) });
  } catch (error) {
    console.error("Geocode fallback error:", error);
    return NextResponse.json({ features: [] }, { status: 502 });
  }
}
