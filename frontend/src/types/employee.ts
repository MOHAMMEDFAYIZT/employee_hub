export type EmploymentStatus = "active" | "inactive";

export interface Employee {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department_id: number;
  designation: string;
  joining_date: string;
  employment_status: EmploymentStatus;
  created_at: string;
  updated_at: string;
}

export interface EmployeeFormPayload {
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department_id: number;
  designation: string;
  joining_date: string;
  employment_status: EmploymentStatus;
}

export interface EmployeeStatusPayload {
  employment_status: EmploymentStatus;
}

export interface EmployeeQueryParams {
  page?: number;
  limit?: number;
  department_id?: number;
  status?: EmploymentStatus;
  search?: string;
  sort_by?: "id" | "employee_code" | "first_name" | "last_name" | "joining_date" | "created_at";
  sort_order?: "asc" | "desc";
}
