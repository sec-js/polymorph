from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.routers import auth, scans, users

app = FastAPI(
    title=settings.app_name,
    version='0.1.0',
    docs_url='/api/docs' if settings.environment != 'production' else None,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=['http://localhost:5173'] if settings.environment == 'development' else [],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

app.include_router(auth.router,  prefix='/api/v1/auth',  tags=['auth'])
app.include_router(scans.router, prefix='/api/v1/scans', tags=['scans'])
app.include_router(users.router, prefix='/api/v1/users', tags=['users'])


@app.get('/health')
async def health():
    return {'status': 'ok', 'env': settings.environment}
