from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class EmployeeBase(BaseModel):
    """Shared validation fields for creating and updating employees."""

    employee_code: str = Field(min_length=2, max_length=50, examples=["EMP001"])
    first_name: str = Field(min_length=1, max_length=100, examples=["Rahul"])
    last_name: str = Field(min_length=1, max_length=100, examples=["Sharma"])
    email: EmailStr = Field(examples=["rahul.sharma@example.com"])
    phone: str = Field(min_length=7, max_length=30, examples=["+919876543210"])
    department_id: int = Field(gt=0, examples=[1])
    designation: str = Field(min_length=2, max_length=120, examples=["Software Engineer"])
    joining_date: date = Field(examples=["2025-01-15"])

    @field_validator("employee_code", "first_name", "last_name", "phone", "designation")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank or whitespace only.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class EmployeeCreate(EmployeeBase):
    """Request payload for creating an employee."""

    employment_status: Literal["active", "inactive"] = "active"


class EmployeeUpdate(EmployeeBase):
    """Request payload for updating employee details."""

    employment_status: Literal["active", "inactive"] = "active"


class EmployeeStatusUpdate(BaseModel):
    """Request payload for activating or deactivating an employee."""

    employment_status: Literal["active", "inactive"]


class EmployeeResponse(BaseModel):
    """Response representation of an employee."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_code: str
    first_name: str
    last_name: str
    email: EmailStr
    phone: str
    department_id: int
    designation: str
    joining_date: date
    employment_status: str
    created_at: datetime
    updated_at: datetime


class PaginatedEmployeeResponse(BaseModel):
    """Paginated list of employees."""

    items: list[EmployeeResponse]
    total: int
    page: int
    limit: int
    pages: int
