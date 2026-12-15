import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { FormField } from "@/components/common/FormField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createEmployee,
  updateEmployee,
} from "@/features/employees/employeesApi";
import {
  employeeSchema,
  type EmployeeFormValues,
} from "@/features/employees/employeeSchema";
import { getApiErrorMessage } from "@/lib/apiClient";
import type { Department } from "@/types/department";
import type { Employee } from "@/types/employee";

interface EmployeeFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee | null;
  departments: Department[];
  onSuccess: () => void;
}

export function EmployeeFormModal({
  open,
  onOpenChange,
  employee,
  departments,
  onSuccess,
}: EmployeeFormModalProps) {
  const isEditing = Boolean(employee);
  const [serverError, setServerError] = useState<string | null>(null);

  const selectableDepartments = departments.filter(
    (dept) => dept.is_active || dept.id === employee?.department_id
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      employee_code: "",
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      department_id: 0,
      designation: "",
      joining_date: "",
      employment_status: "active",
    },
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset({
        employee_code: employee?.employee_code ?? "",
        first_name: employee?.first_name ?? "",
        last_name: employee?.last_name ?? "",
        email: employee?.email ?? "",
        phone: employee?.phone ?? "",
        department_id: employee?.department_id ?? 0,
        designation: employee?.designation ?? "",
        joining_date: employee?.joining_date ?? "",
        employment_status: employee?.employment_status ?? "active",
      });
    }
  }, [open, employee, reset]);

  const onSubmit = async (values: EmployeeFormValues) => {
    setServerError(null);
    try {
      if (isEditing && employee) {
        await updateEmployee(employee.id, values);
      } else {
        await createEmployee(values);
      }
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Employee" : "Add Employee"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update employee profile and department assignment."
              : "Create a new employee record."}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="emp-code"
              label="Employee Code"
              required
              error={errors.employee_code?.message}
            >
              <Input
                id="emp-code"
                placeholder="e.g. EMP001"
                aria-invalid={Boolean(errors.employee_code)}
                {...register("employee_code")}
              />
            </FormField>

            <FormField
              id="emp-department"
              label="Department"
              required
              error={errors.department_id?.message}
            >
              <Controller
                name="department_id"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value ? String(field.value) : ""}
                    onValueChange={(val) => field.onChange(Number(val))}
                  >
                    <SelectTrigger
                      id="emp-department"
                      aria-invalid={Boolean(errors.department_id)}
                    >
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectableDepartments.map((dept) => (
                        <SelectItem key={dept.id} value={String(dept.id)}>
                          {dept.name}
                          {!dept.is_active ? " (Inactive)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <FormField
              id="emp-first-name"
              label="First Name"
              required
              error={errors.first_name?.message}
            >
              <Input
                id="emp-first-name"
                placeholder="e.g. Rahul"
                aria-invalid={Boolean(errors.first_name)}
                {...register("first_name")}
              />
            </FormField>

            <FormField
              id="emp-last-name"
              label="Last Name"
              required
              error={errors.last_name?.message}
            >
              <Input
                id="emp-last-name"
                placeholder="e.g. Nair"
                aria-invalid={Boolean(errors.last_name)}
                {...register("last_name")}
              />
            </FormField>

            <FormField
              id="emp-email"
              label="Email"
              required
              error={errors.email?.message}
            >
              <Input
                id="emp-email"
                type="email"
                placeholder="rahul@company.com"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </FormField>

            <FormField
              id="emp-phone"
              label="Phone"
              required
              error={errors.phone?.message}
            >
              <Input
                id="emp-phone"
                placeholder="+919876543210"
                aria-invalid={Boolean(errors.phone)}
                {...register("phone")}
              />
            </FormField>

            <FormField
              id="emp-designation"
              label="Designation"
              required
              error={errors.designation?.message}
            >
              <Input
                id="emp-designation"
                placeholder="e.g. Software Engineer"
                aria-invalid={Boolean(errors.designation)}
                {...register("designation")}
              />
            </FormField>

            <FormField
              id="emp-joining-date"
              label="Joining Date"
              required
              error={errors.joining_date?.message}
            >
              <Input
                id="emp-joining-date"
                type="date"
                aria-invalid={Boolean(errors.joining_date)}
                {...register("joining_date")}
              />
            </FormField>
          </div>

          <DialogFooter className="gap-2 pt-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Employee"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
