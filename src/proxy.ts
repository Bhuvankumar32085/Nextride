import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME } from "@/lib/authCookie";

interface DecodedJwtUser {
  _id?: string;
  role?: "user" | "partner" | "admin";
}

function base64UrlToUint8Array(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(str.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyJwtEdge(
  token: string,
  secret: string,
): Promise<DecodedJwtUser | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const headerStr = new TextDecoder().decode(base64UrlToUint8Array(parts[0]!));
    const header = JSON.parse(headerStr);
    if (header?.alg !== "HS256") return null;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );

    const sigBytes = base64UrlToUint8Array(parts[2]!);
    const dataBytes = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuffer).set(sigBytes);
    const dataBuffer = new ArrayBuffer(dataBytes.byteLength);
    new Uint8Array(dataBuffer).set(dataBytes);
    const valid = await crypto.subtle.verify("HMAC", key, sigBuffer, dataBuffer);
    if (!valid) return null;

    const payloadStr = new TextDecoder().decode(base64UrlToUint8Array(parts[1]!));
    const payload = JSON.parse(payloadStr);
    if (typeof payload?.exp === "number" && payload.exp * 1000 < Date.now()) {
      return null;
    }

    return payload?.user || null;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const secret = process.env.JWT_SECRET || "";

  const user = token && secret ? await verifyJwtEdge(token, secret) : null;

  if (!user?._id) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin") && user.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (
    pathname.startsWith("/partner") &&
    !pathname.startsWith("/partner/onboarding") &&
    user.role !== "partner"
  ) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (
    pathname.startsWith("/video-kyc") &&
    user.role !== "partner" &&
    user.role !== "admin"
  ) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/user/:path*",
    "/partner/:path*",
    "/admin/:path*",
    "/video-kyc/:path*",
  ],
};
