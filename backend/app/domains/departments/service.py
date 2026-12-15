import math
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from app.domains.departments.models import Department
from app.domains.departments.schemas import (
    DepartmentCreate,
    DepartmentStatusUpdate,
    DepartmentUpdate,
    PaginatedDepartmentResponse,
)
from app.domains.employees.models import Employee


def create_department(db: Session, payload: DepartmentCreate) -> Department:
    """Create a new department if the name is unique (case-insensitive)."""
    existing = db.scalar(
        select(Department).where(func.lower(Department.name) == payload.name.lower())
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Department with name '{payload.name}' already exists.",
        )

    department = Department(
        name=payload.name,
        description=payload.description.strip() if payload.description else None,
        is_active=True,
    )
    db.add(department)
    db.commit()
    db.refresh(department)
    return department


def get_department_by_id(db: Session, department_id: int) -> Department:
    """Retrieve a department by ID or raise 404."""
    department = db.get(Department, department_id)
    if department is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Department with id {department_id} not found.",
        )
    return department


def list_departments(
    db: Session,
    page: int = 1,
    limit: int = 10,
    search: str | None = None,
    is_active: bool | None = None,
    sort_by: Literal["id", "name", "created_at"] = "id",
    sort_order: Literal["asc", "desc"] = "asc",
) -> PaginatedDepartmentResponse:
    """List departments with pagination, search, filtering, and sorting."""
    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Department.name.ilike(term),
                Department.description.ilike(term),
            )
        )
    if is_active is not None:
        filters.append(Department.is_active == is_active)

    count_stmt = select(func.count()).select_from(Department)
    if filters:
        count_stmt = count_stmt.where(*filters)
    total = db.scalar(count_stmt) or 0

    sort_columns = {
        "id": Department.id,
        "name": Department.name,
        "created_at": Department.created_at,
    }
    order_fn = asc if sort_order == "asc" else desc

    stmt = select(Department)
    if filters:
        stmt = stmt.where(*filters)
    stmt = (
        stmt.order_by(order_fn(sort_columns[sort_by]))
        .offset((page - 1) * limit)
        .limit(limit)
    )
    items = list(db.scalars(stmt).all())
    pages = math.ceil(total / limit) if total > 0 else 0

    return PaginatedDepartmentResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


def update_department(
    db: Session, department_id: int, payload: DepartmentUpdate
) -> Department:
    """Update department details while enforcing unique names."""
    department = get_department_by_id(db, department_id)

    duplicate = db.scalar(
        select(Department).where(
            func.lower(Department.name) == payload.name.lower(),
            Department.id != department_id,
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Department with name '{payload.name}' already exists.",
        )

    department.name = payload.name
    department.description = payload.description.strip() if payload.description else None
    db.commit()
    db.refresh(department)
    return department


def update_department_status(
    db: Session, department_id: int, payload: DepartmentStatusUpdate
) -> Department:
    """Activate or deactivate a department; block deactivation if active employees exist."""
    department = get_department_by_id(db, department_id)

    if not payload.is_active:
        active_employee_count = db.scalar(
            select(func.count())
            .select_from(Employee)
            .where(
                Employee.department_id == department_id,
                Employee.employment_status == "active",
            )
        ) or 0
        if active_employee_count > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Cannot deactivate department '{department.name}' because "
                    f"{active_employee_count} active employee(s) are assigned to it."
                ),
            )

    department.is_active = payload.is_active
    db.commit()
    db.refresh(department)
    return department
