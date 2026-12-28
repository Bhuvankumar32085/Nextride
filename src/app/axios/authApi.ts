import axios from "axios";

export const authApi = axios.create({
  baseURL: "/api/proxy/auth",
  withCredentials: true,
});
