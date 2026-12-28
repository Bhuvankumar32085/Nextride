import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  setAuthCookie,
} from "@/lib/authCookie";

const SERVICE_BASE_URLS: Record<string, () => string> = {
  auth: () =>
    (
      process.env.AUTH_API_URL ||
      process.env.NEXT_PUBLIC_AUTH_API ||
      "http://localhost:5000/api/v1/user"
    ).replace(/\/$/, ""),
  notification: () =>
    (
      process.env.NOTIFICATION_API_URL ||
      process.env.NEXT_PUBLIC_NOTIFICATION_API ||
      "http://localhost:5001/api/v1/notification"
    ).replace(/\/$/, ""),
  ride: () =>
    (
      process.env.RIDE_API_URL ||
      process.env.NEXT_PUBLIC_RIDER_API ||
      "http://localhost:5002/api/v1/ride"
    ).replace(/\/$/, ""),
  utils: () =>
    (
      process.env.UTILS_API_URL ||
      process.env.NEXT_PUBLIC_UTILS_API ||
      "http://localhost:5003/api/v1/cloudinary"
    ).replace(/\/$/, ""),
  realtime: () =>
    (
      process.env.REALTIME_API_URL ||
      process.env.NEXT_PUBLIC_REALTIME_URL ||
      "http://localhost:5004"
    ).replace(/\/$/, ""),
  booking: () =>
    (
      process.env.BOOKING_API_URL ||
      process.env.NEXT_PUBLIC_BOOKING_API ||
      "http://localhost:5005/api/v1/booking"
    ).replace(/\/$/, ""),
};

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ service: string; path: string[] }> },
) {
  const { service, path } = await context.params;
  const resolveBase = SERVICE_BASE_URLS[service];

  if (!resolveBase) {
    return NextResponse.json(
      { success: false, message: "Unknown proxy service" },
      { status: 404 },
    );
  }

  const joinedPath = path.map((seg) => encodeURIComponent(seg)).join("/");
  const search = req.nextUrl.search || "";
  const targetUrl = `${resolveBase()}/${joinedPath}${search}`;

  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }

  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (cookieToken) {
    headers.set("authorization", `Bearer ${cookieToken}`);
  }

  let body: ArrayBuffer | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = await req.arrayBuffer();
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      signal: AbortSignal.timeout(55000),
    });
  } catch (error) {
    console.error(`Proxy error [${service}/${joinedPath}]:`, error);
    return NextResponse.json(
      { success: false, message: "Upstream service unavailable" },
      { status: 502 },
    );
  }

  const upstreamContentType = upstreamRes.headers.get("content-type") || "";

  if (upstreamContentType.includes("application/json")) {
    const jsonData = await upstreamRes.json().catch(() => ({}));
    let mintedToken: string | null = null;

    if (typeof jsonData?.token === "string" && jsonData.token) {
      mintedToken = jsonData.token;
      delete jsonData.token;
    } else if (
      typeof jsonData?.data?.token === "string" &&
      jsonData.data.token
    ) {
      mintedToken = jsonData.data.token;
      delete jsonData.data.token;
    }

    const res = NextResponse.json(jsonData, { status: upstreamRes.status });

    if (mintedToken && upstreamRes.ok) {
      setAuthCookie(res, mintedToken);
    }

    if (service === "auth" && joinedPath === "logout") {
      clearAuthCookie(res);
    }

    return res;
  }

  const textBody = await upstreamRes.arrayBuffer();
  const res = new NextResponse(textBody, {
    status: upstreamRes.status,
    headers: {
      "content-type": upstreamContentType || "text/plain",
    },
  });

  if (service === "auth" && joinedPath === "logout") {
    clearAuthCookie(res);
  }

  return res;
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
