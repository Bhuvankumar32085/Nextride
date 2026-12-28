import jwt, { JwtPayload } from "jsonwebtoken";
import type { NextResponse } from "next/server";

export const AUTH_COOKIE_NAME = "nextride_token";

export const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 7 * 24 * 60 * 60,
};

export interface SessionUser {
  _id: string;
  name: string;
  email: string;
  role: "user" | "partner" | "admin";
  image?: string;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
    }) as JwtPayload;
    if (!decoded?.user?._id) return null;
    return decoded.user as SessionUser;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: NextResponse, token: string) {
  res.cookies.set(AUTH_COOKIE_NAME, token, authCookieOptions);
}

export function clearAuthCookie(res: NextResponse) {
  res.cookies.set(AUTH_COOKIE_NAME, "", {
    ...authCookieOptions,
    maxAge: 0,
  });
}
