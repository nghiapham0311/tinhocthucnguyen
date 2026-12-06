"""Lỗi API thống nhất: {"detail": "<câu tiếng Việt hiển thị được>", "field": "<tên ô, nếu có>"}."""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(self, status: int, detail: str, field: str | None = None, code: str | None = None):
        self.status = status
        self.detail = detail
        self.field = field
        self.code = code  # mã máy đọc được, ví dụ "unverified", "not_enrolled"


def error_body(detail: str, field: str | None = None, code: str | None = None) -> dict:
    body = {'detail': detail}
    if field:
        body['field'] = field
    if code:
        body['code'] = code
    return body


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError):
        return JSONResponse(error_body(exc.detail, exc.field, exc.code), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        # Lỗi do schema (thiếu ô, sai kiểu). Lỗi nội dung (email sai, mật khẩu yếu) trả ApiError 422.
        err = exc.errors()[0] if exc.errors() else {}
        loc = [str(x) for x in err.get('loc', []) if x != 'body']
        field = loc[0] if loc else None
        return JSONResponse(error_body('Dữ liệu gửi lên chưa hợp lệ.', field), status_code=422)
