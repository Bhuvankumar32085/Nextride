import axios from "axios";

export const cloudinaryApi = axios.create({
  baseURL: "/api/proxy/utils",
  withCredentials: true,
});

export const utilsApi = cloudinaryApi;
