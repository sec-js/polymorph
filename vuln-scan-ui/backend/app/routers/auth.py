from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException, status, Depends
from jose import jwt
from pydantic import BaseModel

from app.config import settings
from app.middleware.rbac import get_current_user
from app.models.user import TokenResponse, UserResponse

router = APIRouter()

# ---------------------------------------------------------------------------
# Stub user store — replace with DB queries in production
# ---------------------------------------------------------------------------
_USERS = {
    'admin@example.com': {
        'id': 'u1', 'name': 'Admin User', 'email': 'admin@example.com',
        'password_hash': '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',  # secret
        'role': 'admin',
    },
    'scanner@example.com': {
        'id': 'u2', 'name': 'Scanner User', 'email': 'scanner@example.com',
        'password_hash': '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
        'role': 'scanner',
    },
}


def _make_token(user: dict) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode(
        {'sub': user['id'], 'email': user['email'], 'role': user['role'], 'exp': expire},
        settings.secret_key,
        algorithm='HS256',
    )


def _user_response(u: dict) -> UserResponse:
    from app.middleware.rbac import ROLE_PERMISSIONS
    return UserResponse(
        id=u['id'], name=u['name'], email=u['email'],
        role=u['role'], roles=[u['role']],
        last_active=None,
    )


class LoginRequest(BaseModel):
    email:    str
    password: str


@router.post('/login', response_model=TokenResponse)
async def login(req: LoginRequest):
    from passlib.context import CryptContext
    ctx = CryptContext(schemes=['bcrypt'], deprecated='auto')

    user = _USERS.get(req.email)
    if not user or not ctx.verify(req.password, user['password_hash']):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid credentials')

    return TokenResponse(access_token=_make_token(user), user=_user_response(user))


@router.get('/me', response_model=UserResponse)
async def me(current_user: dict = Depends(get_current_user)):
    user = next((u for u in _USERS.values() if u['id'] == current_user['sub']), None)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='User not found')
    return _user_response(user)
