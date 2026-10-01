import axios from "axios";

export const bookingApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_BOOKING_API,
  withCredentials: true,
});

bookingApi.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
