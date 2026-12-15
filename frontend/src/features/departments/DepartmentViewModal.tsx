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
import { formatDateTime } from "@/lib/formatters";
import type { Department } from "@/types/department";

interface DepartmentViewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: Department | null;
}

export function DepartmentViewModal({
  open,
  onOpenChange,
  department,
}: DepartmentViewModalProps) {
  if (!department) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{department.name}</DialogTitle>
          <DialogDescription>Department details</DialogDescription>
        </DialogHeader>

        <dl className="divide-y divide-slate-100 text-sm">
          <div className="flex items-center justify-between py-3">
            <dt className="font-medium text-slate-500">Status</dt>
            <dd>
              <StatusBadge active={department.is_active} />
            </dd>
          </div>
          <div className="py-3">
            <dt className="font-medium text-slate-500">Description</dt>
            <dd className="mt-1 whitespace-pre-wrap text-slate-800">
              {department.description || "No description provided."}
            </dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="font-medium text-slate-500">Created At</dt>
            <dd className="text-slate-700">
              {formatDateTime(department.created_at)}
            </dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="font-medium text-slate-500">Last Updated</dt>
            <dd className="text-slate-700">
              {formatDateTime(department.updated_at)}
            </dd>
          </div>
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
