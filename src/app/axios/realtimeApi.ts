import axios from "axios";

export const realtimeApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_REALTIME_URL,
  withCredentials: true,
});

realtimeApi.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
