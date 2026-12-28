import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/authCookie";

function generateZegoToken04(
  appId: number,
  userId: string,
  secret: string,
  effectiveTimeInSeconds = 3600,
): string {
  const now = Math.floor(Date.now() / 1000);
  const expire = now + effectiveTimeInSeconds;

  const tokenInfo = {
    app_id: appId,
    user_id: userId,
    nonce: crypto.randomInt(1, 2147483647),
    ctime: now,
    expire,
    payload: "",
  };

  const ivStr = crypto.randomBytes(8).toString("hex"); // 16 ASCII chars
  const keyBuf = Buffer.from(secret, "utf8");
  const algorithm =
    keyBuf.length === 32
      ? "aes-256-cbc"
      : keyBuf.length === 24
        ? "aes-192-cbc"
        : "aes-128-cbc";

  const cipher = crypto.createCipheriv(
    algorithm,
    keyBuf,
    Buffer.from(ivStr, "utf8"),
  );
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(tokenInfo), "utf8"),
    cipher.final(),
  ]);

  const ivBuf = Buffer.from(ivStr, "utf8");
  const packet = Buffer.alloc(28 + encrypted.length);
  packet.writeUInt32BE(0, 0);
  packet.writeUInt32BE(expire, 4);
  packet.writeUInt16BE(ivBuf.length, 8);
  ivBuf.copy(packet, 10);
  packet.writeUInt16BE(encrypted.length, 26);
  encrypted.copy(packet, 28);

  return `04${packet.toString("base64")}`;
}

export async function POST(req: NextRequest) {
  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  const user = verifySessionToken(cookieToken);

  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (user.role !== "partner" && user.role !== "admin") {
    return NextResponse.json(
      { message: "Forbidden: Video KYC is only for partners and admins" },
      { status: 403 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const roomId = typeof body?.roomId === "string" ? body.roomId.trim() : "";

  if (!roomId) {
    return NextResponse.json(
      { message: "roomId is required" },
      { status: 400 },
    );
  }

  const appID = Number(process.env.ZEGO_APP_ID);
  const serverSecret = (process.env.ZEGO_SERVER_SECRET || "").trim();

  if (!appID || !serverSecret) {
    return NextResponse.json(
      { message: "Video KYC credentials are not configured on server" },
      { status: 500 },
    );
  }

  const token = generateZegoToken04(appID, String(user._id), serverSecret, 3600);

  return NextResponse.json({
    appID,
    token,
    userID: String(user._id),
    userName: user.name || "NextRide User",
  });
}
