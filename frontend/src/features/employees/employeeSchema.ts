import { z } from "zod";

export const employeeSchema = z.object({
  employee_code: z
    .string()
    .trim()
    .min(2, "Employee code must be at least 2 characters.")
    .max(50, "Employee code cannot exceed 50 characters."),
  first_name: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(100, "First name cannot exceed 100 characters."),
  last_name: z
    .string()
    .trim()
    .min(1, "Last name is required.")
    .max(100, "Last name cannot exceed 100 characters."),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z
    .string()
    .trim()
    .min(7, "Phone number must be at least 7 characters.")
    .max(30, "Phone number cannot exceed 30 characters."),
  department_id: z.coerce
    .number()
    .int()
    .positive("Please select a department."),
  designation: z
    .string()
    .trim()
    .min(2, "Designation must be at least 2 characters.")
    .max(120, "Designation cannot exceed 120 characters."),
  joining_date: z.string().min(1, "Joining date is required."),
  employment_status: z.enum(["active", "inactive"]),
});

export type EmployeeFormValues = z.infer<typeof employeeSchema>;
