"""
RBAC middleware.

Roles:   admin > scanner > viewer
Perms:   each role carries an explicit permission set checked per endpoint.
IAM sync: on role change, propagates to AWS IAM group membership and GCP IAM
          bindings via app.services.iam_sync.
"""
from functools import wraps
from typing import Callable, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError

from app.config import settings

bearer_scheme = HTTPBearer()

ROLE_PERMISSIONS: dict[str, set[str]] = {
    'admin':   {'scans:create', 'scans:read', 'scans:delete', 'users:manage', 'roles:manage', 'settings:write'},
    'scanner': {'scans:create', 'scans:read'},
    'viewer':  {'scans:read'},
}


def _decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.secret_key, algorithms=['HS256'])
    except JWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid token') from exc


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> dict:
    payload = _decode_token(credentials.credentials)
    return payload


def require_permission(permission: str) -> Callable:
    """FastAPI dependency that enforces a single permission gate."""
    async def dependency(user: dict = Depends(get_current_user)) -> dict:
        role  = user.get('role', 'viewer')
        perms = ROLE_PERMISSIONS.get(role, set())
        if permission not in perms:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{role}' lacks permission '{permission}'",
            )
        return user
    return dependency


def require_role(*roles: str) -> Callable:
    """FastAPI dependency that enforces one of the allowed roles."""
    async def dependency(user: dict = Depends(get_current_user)) -> dict:
        if user.get('role') not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {roles}",
            )
        return user
    return dependency
