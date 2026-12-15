import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, formatDateTime } from "@/lib/formatters";
import type { Employee } from "@/types/employee";

interface EmployeeViewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee | null;
  departmentName: string;
}

export function EmployeeViewModal({
  open,
  onOpenChange,
  employee,
  departmentName,
}: EmployeeViewModalProps) {
  if (!employee) {
    return null;
  }

  const rows: Array<{ label: string; value: string }> = [
    { label: "Employee Code", value: employee.employee_code },
    {
      label: "Full Name",
      value: `${employee.first_name} ${employee.last_name}`,
    },
    { label: "Email", value: employee.email },
    { label: "Phone", value: employee.phone },
    { label: "Department", value: departmentName },
    { label: "Designation", value: employee.designation },
    { label: "Joining Date", value: formatDate(employee.joining_date) },
    { label: "Created At", value: formatDateTime(employee.created_at) },
    { label: "Last Updated", value: formatDateTime(employee.updated_at) },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {employee.first_name} {employee.last_name}
          </DialogTitle>
          <DialogDescription>
            {employee.designation} · {employee.employee_code}
          </DialogDescription>
        </DialogHeader>

        <dl className="divide-y divide-slate-100 text-sm">
          <div className="flex items-center justify-between py-2.5">
            <dt className="font-medium text-slate-500">Employment Status</dt>
            <dd>
              <StatusBadge active={employee.employment_status === "active"} />
            </dd>
          </div>
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-4 py-2.5"
            >
              <dt className="font-medium text-slate-500">{row.label}</dt>
              <dd className="text-right text-slate-800">{row.value}</dd>
            </div>
          ))}
        </dl>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
