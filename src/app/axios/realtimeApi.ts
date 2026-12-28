import axios from "axios";

export const realtimeApi = axios.create({
  baseURL: "/api/proxy/realtime",
  withCredentials: true,
});
