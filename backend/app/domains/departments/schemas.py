from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class DepartmentCreate(BaseModel):
    """Request payload for creating a department."""

    name: str = Field(min_length=2, max_length=120, examples=["Engineering"])
    description: str | None = Field(
        default=None, max_length=1000, examples=["Software engineering and platform teams"]
    )

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Department name must be at least 2 non-whitespace characters.")
        return cleaned


class DepartmentUpdate(BaseModel):
    """Request payload for updating a department."""

    name: str = Field(min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Department name must be at least 2 non-whitespace characters.")
        return cleaned


class DepartmentStatusUpdate(BaseModel):
    """Request payload for activating or deactivating a department."""

    is_active: bool


class DepartmentResponse(BaseModel):
    """Response representation of a department."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class PaginatedDepartmentResponse(BaseModel):
    """Paginated list of departments."""

    items: list[DepartmentResponse]
    total: int
    page: int
    limit: int
    pages: int
