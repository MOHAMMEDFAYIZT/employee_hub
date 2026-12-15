import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, Pencil, Plus, Power, Users } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { DataTable, type Column } from "@/components/common/DataTable";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { Pagination } from "@/components/common/Pagination";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listDepartments } from "@/features/departments/departmentsApi";
import { EmployeeFormModal } from "@/features/employees/EmployeeFormModal";
import { EmployeeViewModal } from "@/features/employees/EmployeeViewModal";
import {
  listEmployees,
  updateEmployeeStatus,
} from "@/features/employees/employeesApi";
import { getApiErrorMessage } from "@/lib/apiClient";
import { formatDate } from "@/lib/formatters";
import type { Department } from "@/types/department";
import type { Employee, EmploymentStatus } from "@/types/employee";

const PAGE_LIMIT = 10;

export function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [viewingEmployee, setViewingEmployee] = useState<Employee | null>(null);
  const [statusTarget, setStatusTarget] = useState<Employee | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchDepartments = useCallback(async () => {
    try {
      const data = await listDepartments({
        page: 1,
        limit: 100,
        sort_by: "name",
        sort_order: "asc",
      });
      setDepartments(data.items);
    } catch {
      // Department lookup failure is surfaced via employee modal if needed.
    }
  }, []);

  const fetchEmployees = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listEmployees({
        page,
        limit: PAGE_LIMIT,
        department_id:
          departmentFilter !== "all" ? Number(departmentFilter) : undefined,
        status:
          statusFilter !== "all"
            ? (statusFilter as EmploymentStatus)
            : undefined,
        search: debouncedSearch || undefined,
        sort_by: "id",
        sort_order: "asc",
      });
      setEmployees(data.items);
      setTotal(data.total);
      setPages(data.pages);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load employees."));
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, departmentFilter, statusFilter]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const departmentMap = useMemo(() => {
    const map = new Map<number, string>();
    departments.forEach((dept) => map.set(dept.id, dept.name));
    return map;
  }, [departments]);

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    setStatusLoading(true);
    setStatusError(null);
    const nextStatus: EmploymentStatus =
      statusTarget.employment_status === "active" ? "inactive" : "active";
    try {
      await updateEmployeeStatus(statusTarget.id, {
        employment_status: nextStatus,
      });
      setStatusTarget(null);
      await fetchEmployees();
    } catch (err) {
      setStatusError(
        getApiErrorMessage(err, "Could not update employee status.")
      );
    } finally {
      setStatusLoading(false);
    }
  };

  const columns: Column<Employee>[] = [
    {
      key: "employee_code",
      header: "Code",
      className: "whitespace-nowrap font-mono text-xs text-slate-600",
      render: (emp) => emp.employee_code,
    },
    {
      key: "name",
      header: "Employee",
      render: (emp) => (
        <div>
          <p className="font-medium text-slate-900">
            {emp.first_name} {emp.last_name}
          </p>
          <p className="text-xs text-slate-500">{emp.email}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      className: "whitespace-nowrap",
      render: (emp) => emp.phone,
    },
    {
      key: "department",
      header: "Department",
      render: (emp) =>
        departmentMap.get(emp.department_id) ?? `Dept #${emp.department_id}`,
    },
    {
      key: "designation",
      header: "Designation",
      render: (emp) => emp.designation,
    },
    {
      key: "joining_date",
      header: "Joining Date",
      className: "whitespace-nowrap",
      render: (emp) => formatDate(emp.joining_date),
    },
    {
      key: "status",
      header: "Status",
      render: (emp) => (
        <StatusBadge active={emp.employment_status === "active"} />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (emp) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`View ${emp.first_name} ${emp.last_name}`}
            onClick={() => setViewingEmployee(emp)}
          >
            <Eye className="h-4 w-4 text-slate-500" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Edit ${emp.first_name} ${emp.last_name}`}
            onClick={() => {
              setEditingEmployee(emp);
              setFormOpen(true);
            }}
          >
            <Pencil className="h-4 w-4 text-slate-500" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={
              emp.employment_status === "active"
                ? `Deactivate ${emp.first_name} ${emp.last_name}`
                : `Activate ${emp.first_name} ${emp.last_name}`
            }
            onClick={() => {
              setStatusError(null);
              setStatusTarget(emp);
            }}
          >
            <Power
              className={
                emp.employment_status === "active"
                  ? "h-4 w-4 text-amber-600"
                  : "h-4 w-4 text-emerald-600"
              }
            />
          </Button>
        </div>
      ),
    },
  ];

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    departmentFilter !== "all" ||
    statusFilter !== "all";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Employees
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage employee profiles, department assignments, and active status.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingEmployee(null);
            setFormOpen(true);
          }}
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Employee
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, code, or email..."
          ariaLabel="Search employees"
        />

        <Select
          value={departmentFilter}
          onValueChange={(value) => {
            setDepartmentFilter(value);
            setPage(1);
          }}
        >
          <SelectTrigger
            aria-label="Filter by department"
            className="w-full bg-white sm:w-48"
          >
            <SelectValue placeholder="All departments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={String(dept.id)}>
                {dept.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value);
            setPage(1);
          }}
        >
          <SelectTrigger
            aria-label="Filter by status"
            className="w-full bg-white sm:w-40"
          >
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <LoadingState message="Loading employees..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchEmployees} />
      ) : employees.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No employees found"
          description={
            hasActiveFilters
              ? "No employees match your current search or filter criteria."
              : "Get started by adding your first employee."
          }
          action={
            !hasActiveFilters ? (
              <Button
                type="button"
                onClick={() => {
                  setEditingEmployee(null);
                  setFormOpen(true);
                }}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Employee
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={employees}
            keyExtractor={(emp) => emp.id}
          />
          <Pagination
            page={page}
            pages={pages}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}

      <EmployeeFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        employee={editingEmployee}
        departments={departments}
        onSuccess={fetchEmployees}
      />

      <EmployeeViewModal
        open={Boolean(viewingEmployee)}
        onOpenChange={(open) => {
          if (!open) setViewingEmployee(null);
        }}
        employee={viewingEmployee}
        departmentName={
          viewingEmployee
            ? (departmentMap.get(viewingEmployee.department_id) ??
              `Dept #${viewingEmployee.department_id}`)
            : ""
        }
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setStatusTarget(null);
            setStatusError(null);
          }
        }}
        title={
          statusTarget?.employment_status === "active"
            ? "Deactivate Employee"
            : "Activate Employee"
        }
        description={
          statusTarget?.employment_status === "active"
            ? `Are you sure you want to mark ${statusTarget.first_name} ${statusTarget.last_name} as inactive?`
            : `Are you sure you want to reactivate ${statusTarget?.first_name} ${statusTarget?.last_name}?`
        }
        confirmLabel={
          statusTarget?.employment_status === "active"
            ? "Deactivate"
            : "Activate"
        }
        destructive={statusTarget?.employment_status === "active"}
        isLoading={statusLoading}
        errorMessage={statusError}
        onConfirm={handleConfirmStatusChange}
      />
    </div>
  );
}
