import { useCallback, useEffect, useState } from "react";
import { Building2, Eye, Pencil, Plus, Power } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { DataTable, type Column } from "@/components/common/DataTable";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { Pagination } from "@/components/common/Pagination";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { DepartmentFormModal } from "@/features/departments/DepartmentFormModal";
import { DepartmentViewModal } from "@/features/departments/DepartmentViewModal";
import {
  listDepartments,
  updateDepartmentStatus,
} from "@/features/departments/departmentsApi";
import { getApiErrorMessage } from "@/lib/apiClient";
import { formatDateTime } from "@/lib/formatters";
import type { Department } from "@/types/department";

const PAGE_LIMIT = 10;

export function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [viewingDepartment, setViewingDepartment] = useState<Department | null>(null);
  const [statusTarget, setStatusTarget] = useState<Department | null>(null);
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
    setIsLoading(true);
    setError(null);
    try {
      const data = await listDepartments({
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch || undefined,
        sort_by: "id",
        sort_order: "asc",
      });
      setDepartments(data.items);
      setTotal(data.total);
      setPages(data.pages);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load departments."));
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    setStatusLoading(true);
    setStatusError(null);
    try {
      await updateDepartmentStatus(statusTarget.id, {
        is_active: !statusTarget.is_active,
      });
      setStatusTarget(null);
      await fetchDepartments();
    } catch (err) {
      setStatusError(
        getApiErrorMessage(err, "Could not update department status.")
      );
    } finally {
      setStatusLoading(false);
    }
  };

  const columns: Column<Department>[] = [
    {
      key: "name",
      header: "Department Name",
      render: (dept) => (
        <span className="font-medium text-slate-900">{dept.name}</span>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (dept) => (
        <span className="line-clamp-2 max-w-md text-slate-600">
          {dept.description || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (dept) => <StatusBadge active={dept.is_active} />,
    },
    {
      key: "updated_at",
      header: "Last Updated",
      className: "whitespace-nowrap",
      render: (dept) => (
        <span className="text-xs text-slate-500">
          {formatDateTime(dept.updated_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (dept) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`View ${dept.name}`}
            onClick={() => setViewingDepartment(dept)}
          >
            <Eye className="h-4 w-4 text-slate-500" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Edit ${dept.name}`}
            onClick={() => {
              setEditingDepartment(dept);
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
              dept.is_active
                ? `Deactivate ${dept.name}`
                : `Activate ${dept.name}`
            }
            onClick={() => {
              setStatusError(null);
              setStatusTarget(dept);
            }}
          >
            <Power
              className={
                dept.is_active
                  ? "h-4 w-4 text-amber-600"
                  : "h-4 w-4 text-emerald-600"
              }
            />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Departments
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage organizational departments and their active status.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingDepartment(null);
            setFormOpen(true);
          }}
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Department
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search departments..."
          ariaLabel="Search departments"
        />
      </div>

      {isLoading ? (
        <LoadingState message="Loading departments..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchDepartments} />
      ) : departments.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No departments found"
          description={
            debouncedSearch
              ? "No departments match your current search."
              : "Get started by creating your first department."
          }
          action={
            !debouncedSearch ? (
              <Button
                type="button"
                onClick={() => {
                  setEditingDepartment(null);
                  setFormOpen(true);
                }}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Department
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={departments}
            keyExtractor={(dept) => dept.id}
          />
          <Pagination
            page={page}
            pages={pages}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}

      <DepartmentFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        department={editingDepartment}
        onSuccess={fetchDepartments}
      />

      <DepartmentViewModal
        open={Boolean(viewingDepartment)}
        onOpenChange={(open) => {
          if (!open) setViewingDepartment(null);
        }}
        department={viewingDepartment}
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
          statusTarget?.is_active
            ? "Deactivate Department"
            : "Activate Department"
        }
        description={
          statusTarget?.is_active
            ? `Are you sure you want to deactivate "${statusTarget.name}"? Departments with active employees cannot be deactivated.`
            : `Are you sure you want to activate "${statusTarget?.name}"?`
        }
        confirmLabel={statusTarget?.is_active ? "Deactivate" : "Activate"}
        destructive={Boolean(statusTarget?.is_active)}
        isLoading={statusLoading}
        errorMessage={statusError}
        onConfirm={handleConfirmStatusChange}
      />
    </div>
  );
}
