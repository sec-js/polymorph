from __future__ import annotations
from datetime import datetime
from typing import Optional
from enum import Enum
from pydantic import BaseModel, EmailStr


class UserRole(str, Enum):
    admin   = 'admin'
    scanner = 'scanner'
    viewer  = 'viewer'


class UserResponse(BaseModel):
    id:          str
    name:        str
    email:       str
    role:        UserRole
    roles:       list[str]
    last_active: Optional[str] = None


class UserRolePatch(BaseModel):
    role: UserRole


class InviteRequest(BaseModel):
    email: EmailStr
    role:  UserRole = UserRole.viewer


class TokenResponse(BaseModel):
    access_token: str
    token_type:   str = 'bearer'
    user:         UserResponse
