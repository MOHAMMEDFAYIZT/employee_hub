from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.common.dependencies import get_current_token_payload, get_current_user
from app.database import get_db
from app.domains.auth.models import User
from app.domains.auth.schemas import LoginRequest, MessageResponse, TokenResponse, UserResponse
from app.domains.auth.service import login_user, logout_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="User login",
    description="Authenticate with email and password to receive a Bearer JWT access token.",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return login_user(db, payload)


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="User logout",
    description="Revoke the current Bearer JWT access token.",
)
def logout(token_payload: dict = Depends(get_current_token_payload)) -> MessageResponse:
    return logout_user(token_payload)


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current user",
    description="Return the profile of the currently authenticated user.",
)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user
