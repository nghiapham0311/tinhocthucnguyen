"""materials: thêm loại 'embed' (trang nhúng Google Sites / Docs / YouTube)

Revision ID: b7c8d9e0f1a2
Revises: a1b2c3d4e5f6
Create Date: 2026-12-10
"""
from collections.abc import Sequence

from alembic import op

revision: str = 'b7c8d9e0f1a2'
down_revision: str | None = 'a1b2c3d4e5f6'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_constraint('materials_kind_check', 'materials', type_='check')
    op.create_check_constraint(
        'materials_kind_check', 'materials', "kind IN ('quiz', 'practice', 'file', 'link', 'page', 'embed')"
    )


def downgrade() -> None:
    op.execute("DELETE FROM materials WHERE kind = 'embed'")
    op.drop_constraint('materials_kind_check', 'materials', type_='check')
    op.create_check_constraint(
        'materials_kind_check', 'materials', "kind IN ('quiz', 'practice', 'file', 'link', 'page')"
    )
