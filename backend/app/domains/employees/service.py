import math
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from app.domains.departments.models import Department
from app.domains.employees.models import Employee
from app.domains.employees.schemas import (
    EmployeeCreate,
    EmployeeStatusUpdate,
    EmployeeUpdate,
    PaginatedEmployeeResponse,
)


def _validate_department(db: Session, department_id: int) -> Department:
    department = db.get(Department, department_id)
    if department is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Department with id {department_id} not found.",
        )
    if not department.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Department '{department.name}' is inactive and cannot accept employees.",
        )
    return department


def _check_uniqueness(
    db: Session,
    employee_code: str,
    email: str,
    exclude_employee_id: int | None = None,
) -> None:
    code_stmt = select(Employee).where(func.lower(Employee.employee_code) == employee_code.lower())
    if exclude_employee_id is not None:
        code_stmt = code_stmt.where(Employee.id != exclude_employee_id)
    if db.scalar(code_stmt) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Employee with code '{employee_code}' already exists.",
        )

    email_stmt = select(Employee).where(func.lower(Employee.email) == email.lower())
    if exclude_employee_id is not None:
        email_stmt = email_stmt.where(Employee.id != exclude_employee_id)
    if db.scalar(email_stmt) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Employee with email '{email}' already exists.",
        )


def create_employee(db: Session, payload: EmployeeCreate) -> Employee:
    """Create a new employee after validating department and unique fields."""
    _validate_department(db, payload.department_id)
    _check_uniqueness(db, payload.employee_code, payload.email)

    employee = Employee(**payload.model_dump())
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


def get_employee_by_id(db: Session, employee_id: int) -> Employee:
    """Retrieve a single employee by ID or raise 404."""
    employee = db.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Employee with id {employee_id} not found.",
        )
    return employee


def list_employees(
    db: Session,
    page: int = 1,
    limit: int = 10,
    department_id: int | None = None,
    employment_status: Literal["active", "inactive"] | None = None,
    search: str | None = None,
    sort_by: Literal[
        "id", "employee_code", "first_name", "last_name", "joining_date", "created_at"
    ] = "id",
    sort_order: Literal["asc", "desc"] = "asc",
) -> PaginatedEmployeeResponse:
    """List employees with pagination, filtering, search, and sorting."""
    filters = []
    if department_id is not None:
        filters.append(Employee.department_id == department_id)
    if employment_status is not None:
        filters.append(Employee.employment_status == employment_status)
    if search:
        term = f"%{search.strip()}%"
        full_name = Employee.first_name + " " + Employee.last_name
        filters.append(
            or_(
                Employee.first_name.ilike(term),
                Employee.last_name.ilike(term),
                full_name.ilike(term),
                Employee.employee_code.ilike(term),
                Employee.email.ilike(term),
            )
        )

    count_stmt = select(func.count()).select_from(Employee)
    if filters:
        count_stmt = count_stmt.where(*filters)
    total = db.scalar(count_stmt) or 0

    sort_columns = {
        "id": Employee.id,
        "employee_code": Employee.employee_code,
        "first_name": Employee.first_name,
        "last_name": Employee.last_name,
        "joining_date": Employee.joining_date,
        "created_at": Employee.created_at,
    }
    order_fn = asc if sort_order == "asc" else desc

    stmt = select(Employee)
    if filters:
        stmt = stmt.where(*filters)
    stmt = (
        stmt.order_by(order_fn(sort_columns[sort_by]))
        .offset((page - 1) * limit)
        .limit(limit)
    )
    items = list(db.scalars(stmt).all())
    pages = math.ceil(total / limit) if total > 0 else 0

    return PaginatedEmployeeResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


def update_employee(
    db: Session, employee_id: int, payload: EmployeeUpdate
) -> Employee:
    """Update employee details after validating department and unique fields."""
    employee = get_employee_by_id(db, employee_id)
    _validate_department(db, payload.department_id)
    _check_uniqueness(
        db,
        payload.employee_code,
        payload.email,
        exclude_employee_id=employee_id,
    )

    for field, value in payload.model_dump().items():
        setattr(employee, field, value)

    db.commit()
    db.refresh(employee)
    return employee


def update_employee_status(
    db: Session, employee_id: int, payload: EmployeeStatusUpdate
) -> Employee:
    """Activate or deactivate an employee without deleting the record."""
    employee = get_employee_by_id(db, employee_id)
    employee.employment_status = payload.employment_status
    db.commit()
    db.refresh(employee)
    return employee
