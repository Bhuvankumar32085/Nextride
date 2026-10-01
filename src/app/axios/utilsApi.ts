import axios from "axios";

export const cloudinaryApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_UTILS_API,
  withCredentials: true,
});

cloudinaryApi.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
