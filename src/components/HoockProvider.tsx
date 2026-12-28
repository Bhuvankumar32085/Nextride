"use client";

import { cloudinaryApi } from "@/app/axios/utilsApi";
import { useGetCurrentUser } from "@/hooks/useGetCurrentUser";
import { useEffect } from "react";

export default function HoockProvider() {
  useEffect(() => {
    const wakeUpService = () => {
      cloudinaryApi.get("/health").catch(() => {
        // Silent background warmup
      });
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(wakeUpService, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }

    const timer = setTimeout(wakeUpService, 1500);
    return () => clearTimeout(timer);
  }, []);

  useGetCurrentUser();
  return null;
}
