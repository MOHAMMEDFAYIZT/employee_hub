import axios, { type AxiosError } from "axios";
import type { ApiErrorPayload } from "@/types/api";

export const TOKEN_STORAGE_KEY = "employeehub_access_token";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url ?? "";
    if (status === 401 && !requestUrl.includes("/auth/login")) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred. Please try again."
): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const data = error.response?.data;
    if (data?.error?.details && data.error.details.length > 0) {
      const first = data.error.details[0];
      const field = first.loc?.slice(-1)[0];
      return field ? `${String(field)}: ${first.msg}` : first.msg;
    }
    if (data?.error?.message) {
      return data.error.message;
    }
    if (data?.detail) {
      return data.detail;
    }
    if (error.message) {
      return error.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
