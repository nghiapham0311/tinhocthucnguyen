import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from . import errors
from .auth import check_same_origin, purge_expired
from .db import SessionLocal, get_db
from .routers import admin, admin_materials, auth, consultations, learning

logging.basicConfig(level=logging.INFO, format='%(levelname)s [%(name)s] %(message)s')
log = logging.getLogger('app')


async def _cleanup_loop():
    while True:
        try:
            with SessionLocal() as db:
                await asyncio.to_thread(purge_expired, db)
        except Exception as e:  # database tạm lỗi → lần sau thử lại
            log.warning('dọn dữ liệu hết hạn lỗi: %s', e)
        await asyncio.sleep(3600)


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(_cleanup_loop())
    yield
    task.cancel()


app = FastAPI(
    title='Tin học Thức Nguyễn API',
    docs_url='/api/docs',
    openapi_url='/api/openapi.json',
    redoc_url=None,
    lifespan=lifespan,
)
errors.install(app)


@app.middleware('http')
async def same_origin_guard(request: Request, call_next):
    if request.url.path.startswith('/api/'):
        problem = check_same_origin(request)
        if problem:
            return JSONResponse({'detail': problem}, status_code=403)
    return await call_next(request)


app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(consultations.router)
app.include_router(learning.router)
app.include_router(admin_materials.router)


@app.get('/api/health', tags=['system'])
def health(db: Session = Depends(get_db)):
    """Docker và nginx dùng để kiểm tra backend + database còn sống."""
    try:
        db.execute(text('SELECT 1'))
    except Exception:
        return JSONResponse({'status': 'error', 'database': 'unreachable'}, status_code=503)
    return {'status': 'ok', 'database': 'ok'}
