import { apiClient } from "@/lib/apiClient";
import type { PaginatedResponse } from "@/types/api";
import type {
  Employee,
  EmployeeFormPayload,
  EmployeeQueryParams,
  EmployeeStatusPayload,
} from "@/types/employee";

export async function listEmployees(
  params: EmployeeQueryParams = {}
): Promise<PaginatedResponse<Employee>> {
  const { data } = await apiClient.get<PaginatedResponse<Employee>>(
    "/employees",
    { params }
  );
  return data;
}

export async function getEmployeeById(id: number): Promise<Employee> {
  const { data } = await apiClient.get<Employee>(`/employees/${id}`);
  return data;
}

export async function createEmployee(
  payload: EmployeeFormPayload
): Promise<Employee> {
  const { data } = await apiClient.post<Employee>("/employees", payload);
  return data;
}

export async function updateEmployee(
  id: number,
  payload: EmployeeFormPayload
): Promise<Employee> {
  const { data } = await apiClient.put<Employee>(`/employees/${id}`, payload);
  return data;
}

export async function updateEmployeeStatus(
  id: number,
  payload: EmployeeStatusPayload
): Promise<Employee> {
  const { data } = await apiClient.patch<Employee>(
    `/employees/${id}/status`,
    payload
  );
  return data;
}
