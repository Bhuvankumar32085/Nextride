import axios from "axios";

export const bookingApi = axios.create({
  baseURL: "/api/proxy/booking",
  withCredentials: true,
});
