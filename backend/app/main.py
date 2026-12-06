from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from .db import get_db

# Tài liệu API (/api/docs) chỉ để phát triển; tắt trên môi trường thật ở giai đoạn sau nếu cần.
app = FastAPI(
    title='Tin học Thức Nguyễn API',
    docs_url='/api/docs',
    openapi_url='/api/openapi.json',
    redoc_url=None,
)


@app.get('/api/health', tags=['system'])
def health(db: Session = Depends(get_db)):
    """Docker và nginx dùng để kiểm tra backend + database còn sống."""
    try:
        db.execute(text('SELECT 1'))
    except Exception:
        return JSONResponse({'status': 'error', 'database': 'unreachable'}, status_code=503)
    return {'status': 'ok', 'database': 'ok'}
