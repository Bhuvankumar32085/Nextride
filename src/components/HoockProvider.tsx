"use client";

import { authApi } from "@/app/axios/authApi";
import { bookingApi } from "@/app/axios/bookingApi";
import { notificationApi } from "@/app/axios/notificationApi";
import { realtimeApi } from "@/app/axios/realtimeApi";
import { rideApi } from "@/app/axios/rideApi";
import { cloudinaryApi } from "@/app/axios/utilsApi";
import { useGetCurrentUser } from "@/hooks/useGetCurrentUser";
import { useEffect } from "react";

const WARMUP_STORAGE_KEY = "nextride:services_warmed_at";
const WARMUP_COOLDOWN_MS = 5 * 60 * 1000;

export default function HoockProvider() {
  useEffect(() => {
    const wakeUpServices = () => {
      try {
        const lastWarmed = Number(
          window.sessionStorage.getItem(WARMUP_STORAGE_KEY) || "0",
        );
        if (lastWarmed && Date.now() - lastWarmed < WARMUP_COOLDOWN_MS) {
          return;
        }
        window.sessionStorage.setItem(WARMUP_STORAGE_KEY, String(Date.now()));
      } catch {
        // Ignore storage errors in restricted browsing modes
      }

      const serviceClients = [
        authApi,
        notificationApi,
        rideApi,
        cloudinaryApi,
        realtimeApi,
        bookingApi,
      ];

      void Promise.allSettled(
        serviceClients.map((client) =>
          client.get("/health", { timeout: 60000 }),
        ),
      );
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(wakeUpServices, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }

    const timer = setTimeout(wakeUpServices, 1500);
    return () => clearTimeout(timer);
  }, []);

  useGetCurrentUser();
  return null;
}
