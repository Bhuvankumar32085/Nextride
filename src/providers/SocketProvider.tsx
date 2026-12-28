"use client";

import { useEffect } from "react";
import { socket } from "@/realtime/socket";
import { useAppSelector } from "@/app/redux/hooks";

const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const userId = useAppSelector((store) => store.user.loggedUser?._id);
  const userRole = useAppSelector((store) => store.user.loggedUser?.role);

  useEffect(() => {
    let cancelled = false;
    let watchId: number | null = null;
    let lastSentAt = 0;

    const connectWithShortLivedToken = async () => {
      if (!userId) {
        if (socket.connected) {
          socket.disconnect();
        }
        return;
      }

      try {
        const res = await fetch("/api/auth/socket-token", {
          credentials: "include",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.token || cancelled) return;

        socket.auth = { token: data.token };
        if (!socket.connected) {
          socket.connect();
        }
      } catch {
        // Non-fatal if realtime token fetch fails
      }
    };

    const startPartnerLocationWatch = () => {
      if (userRole !== "partner" || !("geolocation" in navigator)) return;

      watchId = navigator.geolocation.watchPosition(
        (position) => {
          const now = Date.now();
          if (now - lastSentAt < 4000) return;
          lastSentAt = now;

          socket.emit("user:location:update", {
            lat: position.coords.latitude,
            lon: position.coords.longitude,
            timestamp: now,
          });
        },
        () => {
          // Ignore GPS permission denials
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 10000,
        },
      );
    };

    const handleConnect = () => {
      startPartnerLocationWatch();
    };

    socket.on("connect", handleConnect);
    connectWithShortLivedToken();

    return () => {
      cancelled = true;
      if (watchId !== null && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
      socket.off("connect", handleConnect);
    };
  }, [userId, userRole]);

  return <>{children}</>;
};

export default SocketProvider;
