"""materials: mô tả, thông tin tệp + nạp tài liệu từ bản demo

Revision ID: a1b2c3d4e5f6
Revises: f706c6124bdd
Create Date: 2026-12-07
"""
import json
import os
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = 'a1b2c3d4e5f6'
down_revision: str | None = 'f706c6124bdd'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CONTENT_DIR = Path(os.environ.get('CONTENT_DIR', '/app/content'))


def upgrade() -> None:
    op.add_column('materials', sa.Column('description', sa.Text(), nullable=True))
    op.add_column('materials', sa.Column('file_name', sa.String(length=255), nullable=True))
    op.add_column('materials', sa.Column('file_size', sa.BigInteger(), nullable=True))
    op.add_column('materials', sa.Column('mime', sa.String(length=120), nullable=True))

    # Nạp tài liệu bản demo một lần (khóa học do seed tạo nên có thể chưa có → tạo nếu thiếu)
    conn = op.get_bind()
    courses = {
        'basic': ('CNTT cơ bản', 'Ôn thi chứng chỉ Ứng dụng CNTT cơ bản', 10),
        'advanced': ('CNTT nâng cao', 'Ôn thi chứng chỉ Ứng dụng CNTT nâng cao', 20),
        'office': ('Tin học văn phòng', 'Word, Excel, PowerPoint và in ấn cho người đi làm', 30),
    }
    for code, (title, desc, order) in courses.items():
        conn.execute(
            sa.text(
                'INSERT INTO courses (code, title, description, sort_order) VALUES (:c, :t, :d, :o) '
                'ON CONFLICT (code) DO NOTHING'
            ),
            {'c': code, 't': title, 'd': desc, 'o': order},
        )
    data = json.loads((CONTENT_DIR / 'demo-materials.json').read_text(encoding='utf-8'))
    insert = sa.text(
        'INSERT INTO materials (course_id, kind, title, description, body, file_path, file_name, file_size, mime, sort_order) '
        'SELECT id, :kind, :title, :description, :body, :file_path, :file_name, :file_size, :mime, :sort_order '
        'FROM courses WHERE code = :code'
    ).bindparams(sa.bindparam('body', type_=postgresql.JSONB))
    for code, items in data.items():
        for i, m in enumerate(items, 1):
            row = {
                'code': code, 'kind': m['kind'], 'title': m['title'], 'description': m.get('description'),
                'body': m.get('body'), 'file_path': None, 'file_name': None, 'file_size': None, 'mime': None,
                'sort_order': i * 10,
            }
            if m['kind'] == 'page':
                src = CONTENT_DIR / m['file']
                row.update(file_path=f"pages/{m['file']}", file_name=m['file'],
                           file_size=src.stat().st_size if src.exists() else None, mime='text/html')
            conn.execute(insert, row)


def downgrade() -> None:
    op.execute('DELETE FROM materials')
    op.drop_column('materials', 'mime')
    op.drop_column('materials', 'file_size')
    op.drop_column('materials', 'file_name')
    op.drop_column('materials', 'description')
