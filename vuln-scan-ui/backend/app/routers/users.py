from fastapi import APIRouter, Depends, HTTPException, status
import uuid

from app.middleware.rbac import require_permission
from app.models.user import UserResponse, UserRolePatch, InviteRequest
from app.services.iam_sync import sync_user_role

router = APIRouter()

# In-memory store — replace with DB in production
_USERS: dict[str, dict] = {
    'u1': {'id': 'u1', 'name': 'Admin User',   'email': 'admin@example.com',   'role': 'admin',   'last_active': '2026-06-24'},
    'u2': {'id': 'u2', 'name': 'Scanner User',  'email': 'scanner@example.com', 'role': 'scanner', 'last_active': '2026-06-23'},
}


def _to_response(u: dict) -> UserResponse:
    return UserResponse(
        id=u['id'], name=u['name'], email=u['email'],
        role=u['role'], roles=[u['role']],
        last_active=u.get('last_active'),
    )


@router.get('', response_model=list[UserResponse])
async def list_users(user: dict = Depends(require_permission('users:manage'))):
    return [_to_response(u) for u in _USERS.values()]


@router.post('/invite', response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def invite_user(
    body: InviteRequest,
    user: dict = Depends(require_permission('users:manage')),
):
    if any(u['email'] == body.email for u in _USERS.values()):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='User already exists')

    new_user = {
        'id':          str(uuid.uuid4()),
        'name':        body.email.split('@')[0],
        'email':       body.email,
        'role':        body.role,
        'last_active': None,
    }
    _USERS[new_user['id']] = new_user
    await sync_user_role(new_user['email'], body.role)
    return _to_response(new_user)


@router.patch('/{user_id}/role', response_model=UserResponse)
async def change_role(
    user_id: str,
    body: UserRolePatch,
    current_user: dict = Depends(require_permission('roles:manage')),
):
    u = _USERS.get(user_id)
    if not u:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='User not found')

    u['role'] = body.role
    await sync_user_role(u['email'], body.role)
    return _to_response(u)


@router.delete('/{user_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: str,
    current_user: dict = Depends(require_permission('users:manage')),
):
    if user_id not in _USERS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='User not found')
    del _USERS[user_id]
