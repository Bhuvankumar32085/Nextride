"use client";

import { useEffect } from "react";
import { socket } from "@/realtime/socket";
import { useAppSelector } from "@/app/redux/hooks";

const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const { loggedUser } = useAppSelector((store) => store.user);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    let watchId: number | null = null;

    if (token && loggedUser) {
      socket.auth = {
        token,
      };

      if (!socket.connected) {
        socket.connect();
      }

      const handleConnect = () => {
        if ("geolocation" in navigator) {
          watchId = navigator.geolocation.watchPosition(
            (position) => {
              const { latitude, longitude } = position.coords;

              socket.emit("user:location:update", {
                lat: latitude,
                lon: longitude,
                timestamp: Date.now(),
              });
            },
            (error) => {
              console.log("Location Error:", error.message);
            },
            {
              enableHighAccuracy: true,
              maximumAge: 5000,
              timeout: 10000,
            },
          );
        }
      };

      if (socket.connected) {
        handleConnect();
      } else {
        socket.on("connect", handleConnect);
      }

      socket.on("connect_error", (err) => {
        console.log("Socket Error:", err.message);
      });
    } else {
      if (socket.connected) {
        socket.disconnect();
      }
    }

    return () => {
      if (watchId !== null && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
      socket.off("connect");
      socket.off("connect_error");
    };
  }, [loggedUser]);

  return <>{children}</>;
};

export default SocketProvider;
