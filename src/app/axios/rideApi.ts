import axios from "axios";

export const rideApi = axios.create({
  baseURL: "/api/proxy/ride",
  withCredentials: true,
});
