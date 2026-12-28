import type { Metadata } from "next";
import { DM_Mono, DM_Sans } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import GoogleProvider from "@/components/GoogleProvider";
import ReduxProvider from "./redux/ReduxProvider";
import HoockProvider from "@/components/HoockProvider";
import SocketProvider from "@/providers/SocketProvider";
import Script from "next/script";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NextRide",
  description:
    "This project is built using a Microservices Architecture with real-time communication, scalable backend systems, and containerized deployment — just like real-world startups.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${dmMono.variable}`}>
      <body>
        <ReduxProvider>
          <SocketProvider>
            <HoockProvider />
            <GoogleProvider>{children}</GoogleProvider>
            <Toaster
              position="top-right"
              toastOptions={{
                style: {
                  background: "#111",
                  color: "#fff",
                },
              }}
            />
          </SocketProvider>
        </ReduxProvider>
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />
      </body>
    </html>
  );
}
