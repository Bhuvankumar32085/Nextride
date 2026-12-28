import axios from "axios";

export const notificationApi = axios.create({
  baseURL: "/api/proxy/notification",
  withCredentials: true,
});
