from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.common.dependencies import require_admin
from app.database import get_db
from app.domains.auth.models import User
from app.domains.employees.schemas import (
    EmployeeCreate,
    EmployeeResponse,
    EmployeeStatusUpdate,
    EmployeeUpdate,
    PaginatedEmployeeResponse,
)
from app.domains.employees.service import (
    create_employee,
    get_employee_by_id,
    list_employees,
    update_employee,
    update_employee_status,
)

router = APIRouter(prefix="/employees", tags=["Employees"])


@router.post(
    "",
    response_model=EmployeeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create employee",
)
def create_employee_endpoint(
    payload: EmployeeCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> EmployeeResponse:
    return create_employee(db, payload)


@router.get(
    "",
    response_model=PaginatedEmployeeResponse,
    summary="List employees",
)
def list_employees_endpoint(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    department_id: int | None = Query(default=None, gt=0),
    employment_status: Literal["active", "inactive"] | None = Query(
        default=None, alias="status"
    ),
    search: str | None = Query(default=None, max_length=120),
    sort_by: Literal[
        "id", "employee_code", "first_name", "last_name", "joining_date", "created_at"
    ] = Query(default="id"),
    sort_order: Literal["asc", "desc"] = Query(default="asc"),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> PaginatedEmployeeResponse:
    return list_employees(
        db=db,
        page=page,
        limit=limit,
        department_id=department_id,
        employment_status=employment_status,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get(
    "/{employee_id}",
    response_model=EmployeeResponse,
    summary="Get employee by ID",
)
def get_employee_endpoint(
    employee_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> EmployeeResponse:
    return get_employee_by_id(db, employee_id)


@router.put(
    "/{employee_id}",
    response_model=EmployeeResponse,
    summary="Update employee",
)
def update_employee_endpoint(
    employee_id: int,
    payload: EmployeeUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> EmployeeResponse:
    return update_employee(db, employee_id, payload)


@router.patch(
    "/{employee_id}/status",
    response_model=EmployeeResponse,
    summary="Activate or deactivate employee",
)
def update_employee_status_endpoint(
    employee_id: int,
    payload: EmployeeStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> EmployeeResponse:
    return update_employee_status(db, employee_id, payload)
