import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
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
import { Textarea } from "@/components/ui/textarea";
import {
  createDepartment,
  updateDepartment,
} from "@/features/departments/departmentsApi";
import {
  departmentSchema,
  type DepartmentFormValues,
} from "@/features/departments/departmentSchema";
import { getApiErrorMessage } from "@/lib/apiClient";
import type { Department } from "@/types/department";

interface DepartmentFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: Department | null;
  onSuccess: () => void;
}

export function DepartmentFormModal({
  open,
  onOpenChange,
  department,
  onSuccess,
}: DepartmentFormModalProps) {
  const isEditing = Boolean(department);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset({
        name: department?.name ?? "",
        description: department?.description ?? "",
      });
    }
  }, [open, department, reset]);

  const onSubmit = async (values: DepartmentFormValues) => {
    setServerError(null);
    const payload = {
      name: values.name.trim(),
      description: values.description?.trim() ? values.description.trim() : null,
    };

    try {
      if (isEditing && department) {
        await updateDepartment(department.id, payload);
      } else {
        await createDepartment(payload);
      }
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Department" : "Add Department"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the department name or description."
              : "Create a new organizational department."}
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
          <FormField
            id="dept-name"
            label="Department Name"
            required
            error={errors.name?.message}
          >
            <Input
              id="dept-name"
              placeholder="e.g. Engineering"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
          </FormField>

          <FormField
            id="dept-description"
            label="Description"
            error={errors.description?.message}
          >
            <Textarea
              id="dept-description"
              rows={3}
              placeholder="Optional description of department responsibilities"
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
          </FormField>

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
              {isEditing ? "Save Changes" : "Create Department"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
