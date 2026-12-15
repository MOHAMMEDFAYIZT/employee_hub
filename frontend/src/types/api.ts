export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface ApiErrorDetail {
  loc?: Array<string | number>;
  msg: string;
  type?: string;
}

export interface ApiErrorPayload {
  error?: {
    code?: number;
    message?: string;
    details?: ApiErrorDetail[];
  };
  detail?: string;
}
