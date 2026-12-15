export interface Department {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DepartmentFormPayload {
  name: string;
  description?: string | null;
}

export interface DepartmentStatusPayload {
  is_active: boolean;
}

export interface DepartmentQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  is_active?: boolean;
  sort_by?: "id" | "name" | "created_at";
  sort_order?: "asc" | "desc";
}
