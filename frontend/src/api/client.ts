import axios, { AxiosError } from "axios";

const rawApiBase = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
const apiBaseUrl = rawApiBase
  ? rawApiBase.endsWith("/api")
    ? rawApiBase
    : `${rawApiBase}/api`
  : "/api";

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("groupcart_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; fieldErrors?: Record<string, string> }>) => {
    const status = error.response?.status;
    if (status === 401 && !error.config?.url?.includes("/auth/login")) {
      localStorage.removeItem("groupcart_token");
      localStorage.removeItem("groupcart_user");
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; fieldErrors?: Record<string, string> }
      | undefined;
    if (data?.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
      const firstKey = Object.keys(data.fieldErrors)[0];
      return `${firstKey}: ${data.fieldErrors[firstKey]}`;
    }
    if (data?.message) {
      return data.message;
    }
    return err.message || "Request failed";
  }
  if (err instanceof Error) return err.message;
  return "An unexpected error occurred";
}
