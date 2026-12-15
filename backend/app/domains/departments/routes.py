from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.common.dependencies import require_admin
from app.database import get_db
from app.domains.auth.models import User
from app.domains.departments.schemas import (
    DepartmentCreate,
    DepartmentResponse,
    DepartmentStatusUpdate,
    DepartmentUpdate,
    PaginatedDepartmentResponse,
)
from app.domains.departments.service import (
    create_department,
    get_department_by_id,
    list_departments,
    update_department,
    update_department_status,
)

router = APIRouter(prefix="/departments", tags=["Departments"])


@router.post(
    "",
    response_model=DepartmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create department",
)
def create_department_endpoint(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> DepartmentResponse:
    return create_department(db, payload)


@router.get(
    "",
    response_model=PaginatedDepartmentResponse,
    summary="List departments",
)
def list_departments_endpoint(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    is_active: bool | None = Query(default=None),
    sort_by: Literal["id", "name", "created_at"] = Query(default="id"),
    sort_order: Literal["asc", "desc"] = Query(default="asc"),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> PaginatedDepartmentResponse:
    return list_departments(
        db=db,
        page=page,
        limit=limit,
        search=search,
        is_active=is_active,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get(
    "/{department_id}",
    response_model=DepartmentResponse,
    summary="Get department by ID",
)
def get_department_endpoint(
    department_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> DepartmentResponse:
    return get_department_by_id(db, department_id)


@router.put(
    "/{department_id}",
    response_model=DepartmentResponse,
    summary="Update department",
)
def update_department_endpoint(
    department_id: int,
    payload: DepartmentUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> DepartmentResponse:
    return update_department(db, department_id, payload)


@router.patch(
    "/{department_id}/status",
    response_model=DepartmentResponse,
    summary="Activate or deactivate department",
)
def update_department_status_endpoint(
    department_id: int,
    payload: DepartmentStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> DepartmentResponse:
    return update_department_status(db, department_id, payload)
