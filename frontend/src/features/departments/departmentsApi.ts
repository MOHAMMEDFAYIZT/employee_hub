import { apiClient } from "@/lib/apiClient";
import type { PaginatedResponse } from "@/types/api";
import type {
  Department,
  DepartmentFormPayload,
  DepartmentQueryParams,
  DepartmentStatusPayload,
} from "@/types/department";

export async function listDepartments(
  params: DepartmentQueryParams = {}
): Promise<PaginatedResponse<Department>> {
  const { data } = await apiClient.get<PaginatedResponse<Department>>(
    "/departments",
    { params }
  );
  return data;
}

export async function getDepartmentById(id: number): Promise<Department> {
  const { data } = await apiClient.get<Department>(`/departments/${id}`);
  return data;
}

export async function createDepartment(
  payload: DepartmentFormPayload
): Promise<Department> {
  const { data } = await apiClient.post<Department>("/departments", payload);
  return data;
}

export async function updateDepartment(
  id: number,
  payload: DepartmentFormPayload
): Promise<Department> {
  const { data } = await apiClient.put<Department>(`/departments/${id}`, payload);
  return data;
}

export async function updateDepartmentStatus(
  id: number,
  payload: DepartmentStatusPayload
): Promise<Department> {
  const { data } = await apiClient.patch<Department>(
    `/departments/${id}/status`,
    payload
  );
  return data;
}
