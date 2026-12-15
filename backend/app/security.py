from datetime import datetime, timedelta, timezone
from uuid import uuid4

from jose import JWTError, jwt
from pwdlib import PasswordHash

from app.config import settings

password_hasher = PasswordHash.recommended()

# In-memory token revocation store for logout support in single-process deployments.
_revoked_jtis: set[str] = set()


def hash_password(password: str) -> str:
    """Hash a plain-text password using Argon2."""
    return password_hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against a stored hash."""
    return password_hasher.verify(plain_password, hashed_password)


def _get_secret_key() -> str:
    if not settings.SECRET_KEY:
        raise RuntimeError("SECRET_KEY environment variable is not configured.")
    return settings.SECRET_KEY


def create_access_token(
    subject: str,
    role: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Create a signed JWT access token."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    payload = {
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": expire,
        "jti": uuid4().hex,
    }
    return jwt.encode(payload, _get_secret_key(), algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(
            token,
            _get_secret_key(),
            algorithms=[settings.JWT_ALGORITHM],
        )
    except JWTError as exc:
        raise ValueError("Invalid or expired token.") from exc

    jti = payload.get("jti")
    if jti and jti in _revoked_jtis:
        raise ValueError("Token has been revoked.")

    return payload


def revoke_token(jti: str) -> None:
    """Mark a JWT ID as revoked."""
    if jti:
        _revoked_jtis.add(jti)
