import getpass
import logging
import os

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_session_local
from app.domains.auth.models import User
from app.domains.auth.schemas import LoginRequest, MessageResponse, TokenResponse
from app.security import create_access_token, hash_password, revoke_token, verify_password

logger = logging.getLogger(__name__)


def authenticate_user(db: Session, email: str, password: str) -> User:
    """Validate user credentials and return the active user."""
    normalized_email = email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))

    if user is None or not verify_password(password, user.hashed_password):
        logger.warning("Failed login attempt for email=%s", normalized_email)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive.",
        )

    return user


def login_user(db: Session, payload: LoginRequest) -> TokenResponse:
    """Authenticate user and issue a JWT access token."""
    user = authenticate_user(db, payload.email, payload.password)
    access_token = create_access_token(subject=str(user.id), role=user.role)
    logger.info("User logged in: user_id=%s", user.id)
    return TokenResponse(access_token=access_token)


def logout_user(token_payload: dict) -> MessageResponse:
    """Revoke the current JWT token."""
    jti = token_payload.get("jti", "")
    revoke_token(jti)
    logger.info("User logged out: user_id=%s", token_payload.get("sub"))
    return MessageResponse(message="Successfully logged out.")


def create_initial_admin(db: Session, email: str, full_name: str, password: str) -> User:
    """Safely create an initial administrator account if one does not already exist."""
    normalized_email = email.strip().lower()
    if not normalized_email or not full_name.strip() or len(password) < 8:
        raise ValueError(
            "Valid email, full name, and a password of at least 8 characters are required."
        )

    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise ValueError(f"A user with email '{normalized_email}' already exists.")

    admin_user = User(
        email=normalized_email,
        full_name=full_name.strip(),
        hashed_password=hash_password(password),
        role="admin",
        is_active=True,
    )
    db.add(admin_user)
    db.commit()
    db.refresh(admin_user)
    return admin_user


if __name__ == "__main__":
    # Safe CLI helper: python -m app.domains.auth.service
    admin_email = os.getenv("ADMIN_EMAIL") or input("Admin email: ").strip()
    admin_name = os.getenv("ADMIN_FULL_NAME") or input("Admin full name: ").strip()
    admin_password = os.getenv("ADMIN_PASSWORD") or getpass.getpass("Admin password (min 8 chars): ")

    session_factory = get_session_local()
    with session_factory() as session:
        created = create_initial_admin(session, admin_email, admin_name, admin_password)
        print(f"Created admin user id={created.id} email={created.email}")
