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

const geoCache = new Map<string, { features: unknown[]; expiresAt: number }>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  if (bucket.count >= 40) return true;
  bucket.count += 1;
  return false;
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
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { features: [], message: "Too many search requests" },
      { status: 429 },
    );
  }

  const rawQuery = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!rawQuery) {
    return NextResponse.json({ features: [] });
  }

  const query = rawQuery.slice(0, 120);
  const cacheKey = query.toLowerCase();
  const cached = geoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ features: cached.features });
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
        if (geoCache.size > 500) geoCache.clear();
        geoCache.set(cacheKey, {
          features: data.features,
          expiresAt: Date.now() + 5 * 60_000,
        });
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
    const features = mapNominatimToFeatures(items);
    if (geoCache.size > 500) geoCache.clear();
    geoCache.set(cacheKey, {
      features,
      expiresAt: Date.now() + 5 * 60_000,
    });
    return NextResponse.json({ features });
  } catch (error) {
    console.error("Geocode fallback error:", error);
    return NextResponse.json({ features: [] }, { status: 502 });
  }
}
