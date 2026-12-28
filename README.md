# 🚖 NextRide — Full-Stack Microservices Ride-Booking Platform

**NextRide** is a production-grade, real-time ride-booking and fleet logistics platform (inspired by Uber & Ola), engineered with a **Next.js 16 (App Router + Turbopack) BFF frontend** and **6 independent Node.js/TypeScript microservices** communicating over REST, **Socket.IO**, and **RabbitMQ**.

- **Live Web App:** [https://nextride-phi.vercel.app/](https://nextride-phi.vercel.app/)
- **Backend Architecture:** See [services/README.md](../services/README.md)

---

## ✨ Complete Platform Functionality

### 1. 👤 Passenger Experience (`/user/*`)
- **Multi-Vehicle Booking (`/user/book`):** Supports `Bike`, `Auto`, `Car (Next Mini)`, `Loading`, and `Truck` fleet categories.
- **Resilient Address Autocomplete (`/api/geocode`):** Server-side geocoding route with Photon API primary lookup, automatic OpenStreetMap Nominatim fallback, `5 min` in-memory query caching, and IP rate limiting.
- **Live Route & Driver Radar (`/user/search`):**
  - Interactive **OpenStreetMap + Leaflet** dark/light map with animated OSRM driving polyline, real distance (KM), and ETA.
  - Geospatial partner discovery within radius (`POST /get-partnet-with-in-5km`), automatically refreshing every 10s **only when the browser tab is visible** (`document.hidden` guard + instant sync on tab focus).
- **Flexible Checkout (`/user/checkout`):** Supports **Online Payment (Razorpay Checkout)** with real-time server verification and **Cash on Delivery (COD)** with countdown payment expiry handling.
- **Live Ride Tracking & Drop OTP (`/user/ride/[bookingId]`, `/user/active-ride`):**
  - Real-time driver GPS tracking on map via Socket.IO + throttled OSRM route updates (`120m` movement / `15s` cooldown).
  - Real-time **Passenger ↔ Partner Chat** (`RideChatWidget`) powered by Socket.IO + **Google Gemini AI smart reply suggestions**.
  - Secure **4-digit Drop OTP** verification required to complete a ride.
  - Ride cancellation workflow with reason capture and real-time partner notification.

### 2. 🛡️ Family Safety & Live Trip Sharing (`/track/[token]`) — User Security Feature
- **Automatic & On-Demand Family Alerts:** Users can save a trusted **Family Email** (`POST /add-family-email`) or share any active ride directly (`POST /share-ride/:bookingId`).
- **Instant Live Map Link in Email:** Once a ride starts (`confirmed` / `started`), NextRide triggers an asynchronous RabbitMQ event (`Notification Service`) sending a **live tracking link** (`/track/[token]`) to the passenger's family member (via Brevo HTTPS API / SMTP).
- **No-Login Public Live Map:** Family members open `/track/[token]` to see:
  - Live Passenger GPS & Assigned Partner GPS moving in real time over the dedicated Socket.IO `/track` namespace (room joined strictly with matching `bookingId + token`).
  - Pickup, drop-off route, ride status, partner name, and direct call button.
- **Privacy Auto-Redaction After Ride Ends:** As soon as a ride reaches `completed`, `cancelled`, `rejected`, or `expired`, the public tracking endpoint automatically redacts live GPS coordinates, pickup/drop addresses, and the driver's phone number.

### 3. 🤝 Partner Portal & 8-Step Onboarding (`/partner/*`)
- **Guided 8-Step Onboarding:**
  1. **Vehicle Details** (`/partner/onboarding/vehicle`) — Registration format validation (`MH12AB1234` / `BH` series) & uniqueness check.
  2. **Document Upload** (`/partner/onboarding/documents`) — **Direct browser-to-Cloudinary signed upload** for Aadhar Card, Vehicle RC, and Driving License (supports JPG/PNG/PDF).
  3. **Bank & Payout Details** (`/partner/onboarding/bank`) — IFSC, bank account, UPI, and verified mobile number setup.
  4. **Admin Document Review** — Real-time status & rejection reason feedback with instant edit/resubmit flow.
  5. **Live Video KYC** (`/video-kyc/[roomId]`) — 1-on-1 live video verification powered by **ZegoCloud UIKit**, plus Re-Apply workflow if rejected.
  6. **Pricing & Vehicle Photo Setup** (`PricingModal`) — Custom `baseFare`, `pricePerKM`, `waitingCharge`, and direct Cloudinary vehicle photo upload.
  7. **Final Quality Check** — Admin approves/rejects final vehicle profile.
  8. **Ready to Ride (`/partner/dashboard`)** — Live online toggle, incoming booking alerts, ride acceptance/rejection (`/partner/pending-request`), active assignments (`/partner/bookings`), and turn-by-turn ride execution (`/partner/active-ride`).

### 4. 🛠️ Admin Workspace (`/admin/*`)
- **Operations Overview (`/admin/deshboard`):**
  - Partner metrics (Total, Approved, Pending, Rejected) with interactive **Fleet Distribution Donut Chart** (`Recharts`).
  - **Pending Partner Reviews:** Inspect partner profile, Aadhar, RC, License, and Bank details in `PartnerDetailsModal` and approve/reject with reason.
  - **Pending Video KYC Queue:** Launch live ZegoCloud Video KYC rooms (`PATCH /admin/video-kyc/start`) and submit final KYC decisions.
  - **Pending Vehicle Reviews:** Inspect vehicle photos, registration numbers, and fare pricing before final activation.
- **Revenue Intelligence (`/admin/revenue-analytics`):**
  - Total Admin Commission, Today's & 7-Day Revenue, Gross Network Fare, Partner Payouts, Ride Completion vs. Cancellation breakdown (User vs. Partner), Top/Risk Partner performance nodes, and Live Settlement Ledger.

---

## 🔒 Security Architecture

NextRide enforces **defense-in-depth** across browser, edge, BFF proxy, and WebSockets:

1. **`HttpOnly` Cookie Session + Next.js BFF Proxy (`/api/proxy/[service]/[...path]`):**
   - Authentication JWTs returned by backend services are intercepted server-side by the Next.js proxy and stored exclusively in **`HttpOnly` cookies** — never exposed to `localStorage` or browser JavaScript (mitigating XSS token theft).
   - Every frontend API call goes through `/api/proxy/*`, which injects `Authorization: Bearer <cookie>` server-side before forwarding to the target microservice.
2. **Edge Middleware Route Guard (`src/proxy.ts`):**
   - Verifies JWT HMAC-SHA256 signatures and expiration at the Next.js Edge using the Web Crypto API (`crypto.subtle`) before rendering `/user/*`, `/partner/*`, `/admin/*`, or `/video-kyc/*`, enforcing strict RBAC (`user`, `partner`, `admin`).
3. **Ephemeral Socket Tokens (`/api/auth/socket-token`):**
   - Reads the `HttpOnly` session cookie server-side and mints a short-lived **15-minute JWT** specifically for Socket.IO handshakes — keeping `JWT_SECRET` off the client.
4. **Server-Side ZegoCloud Token04 Signing (`/api/zego-token`):**
   - Restricts Video KYC room token generation to verified `partner` and `admin` roles only, encrypting `Token04` on the server with AES-CBC so `ZEGO_SERVER_SECRET` is never exposed to the browser (paired with non-public `ZEGO_APP_ID`).
5. **Signed Direct Media Uploads:**
   - Cloudinary uploads request short-lived server signatures (`POST /api/proxy/utils/signature`) restricted to safe folder prefixes (`nextride`, `nextride/documents`, `nextride/vehicles`), keeping `CLOUDINARTY_API_SECRET` strictly backend-only.

---

## ⚡ Performance Optimizations

- **Direct Browser-to-Cloudinary Uploads:** Bypasses Next.js and Node.js backend memory/payload limits by uploading documents and vehicle photos directly from the browser using signed requests.
- **Route & Component Code Splitting (`next/dynamic`):** Lazy-loads heavy client libraries (`leaflet` + `react-leaflet`, `recharts`, `PricingModal`, `PartnerDetailsModal`, `RideChatWidget`, `@zegocloud/zego-uikit-prebuilt`) so initial page bundles stay small.
- **React Server Components:** `Footer` renders on the server with a minimal client island (`FooterDeveloperLink`) only for role-conditional links.
- **Client Query Caching (`@tanstack/react-query`):** Caches admin dashboards, pending KYC/vehicle queues, partner bookings, and incoming ride pools (`30s` `staleTime`, `5m` `gcTime`) with real-time Socket.IO cache updates to prevent redundant API calls on tab switches.
- **Image & Font Optimization:** Migrated UI avatars, driver profiles, and vehicle photos to **`next/image`** (`res.cloudinary.com`, `lh3.googleusercontent.com`, `i.pravatar.cc`) for automatic WebP/AVIF resizing and zero CLS; fonts (`DM Sans`, `DM Mono`) are self-hosted via `next/font/google`.
- **Smart Network Throttling:** Search polling pauses automatically when `document.hidden` is true, and live tracking throttles OSRM polyline recalculations (`>= 120m` movement or `>= 15s`).

---

## 🧰 Frontend Tech Stack

- **Framework:** Next.js `16.2.1` (App Router, Turbopack), React `19`, TypeScript `5`
- **State & Caching:** Redux Toolkit + Redux Persist, TanStack React Query (`@tanstack/react-query`), Axios
- **Real-Time & Media:** Socket.IO Client, ZegoCloud UIKit Prebuilt, Leaflet + React Leaflet, Razorpay Checkout
- **UI & Visualization:** Tailwind CSS `v4`, Framer Motion, Lucide React, Recharts, React Hot Toast

---

## ⚙️ Environment Variables (`nextride/.env.local`)

Configure these in local `.env.local` and **Vercel Environment Variables**:

### Server-Only (Private — Do NOT prefix with `NEXT_PUBLIC_`)
```env
JWT_SECRET=your_strong_shared_jwt_secret
ZEGO_APP_ID=your_zegocloud_numeric_app_id
ZEGO_SERVER_SECRET=your_zegocloud_server_secret

AUTH_API_URL=http://localhost:5000/api/v1/user
NOTIFICATION_API_URL=http://localhost:5001/api/v1/notification
RIDE_API_URL=http://localhost:5002/api/v1/ride
UTILS_API_URL=http://localhost:5003/api/v1/cloudinary
REALTIME_API_URL=http://localhost:5004
BOOKING_API_URL=http://localhost:5005/api/v1/booking
```

### Browser-Safe Public Variables
```env
NEXT_PUBLIC_AUTH_API=http://localhost:5000/api/v1/user
NEXT_PUBLIC_BOOKING_API=http://localhost:5005/api/v1/booking
NEXT_PUBLIC_REALTIME_URL=http://localhost:5004
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

---

## 🚀 Getting Started Locally

```bash
cd nextride
npm install
npm run dev
```

App runs at `http://localhost:3000`. Make sure the backend microservices in [../services](../services) are running (see [services/README.md](../services/README.md)).

---

## 👨‍💻 Developer

**Bhuvan Kumar** — [GitHub (@Bhuvankumar32085)](https://github.com/Bhuvankumar32085)
