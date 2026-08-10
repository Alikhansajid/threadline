"""
Database layer — asyncpg connection pool + org-scoped queries.

All queries are SELECT-only, scoped to a single organizationId.
Column names match the Prisma schema exactly (quoted camelCase).
"""

import asyncpg
import os
from datetime import datetime


_pool: asyncpg.Pool | None = None


async def init_pool():
    """Create the connection pool at application startup."""
    global _pool
    _pool = await asyncpg.create_pool(
        dsn=os.environ["DATABASE_URL"],
        min_size=2,
        max_size=10,
    )


async def close_pool():
    """Close the pool at application shutdown."""
    global _pool
    if _pool:
        await _pool.close()
        _pool = None


async def get_pool() -> asyncpg.Pool:
    if _pool is None:
        raise RuntimeError("Database pool not initialised. Call init_pool() first.")
    return _pool


async def fetch_org_context(organization_id: str) -> dict:
    """
    Fetch all data needed to answer business questions for one organisation.
    Every query is scoped to organization_id — never cross-tenant.
    Returns a structured Python dict consumed by context_builder.
    """
    pool = await get_pool()

    async with pool.acquire() as conn:
        # ── 1. Active orders with line-item aggregates ──
        orders = await conn.fetch("""
            SELECT
                o.id,
                o."buyerName",
                o."poNumber",
                o.deadline,
                o."paymentTerms",
                o."createdAt",
                COALESCE(SUM(li."totalQty"), 0)                    AS total_units,
                COALESCE(SUM(li."unitPrice" * li."totalQty"), 0)   AS order_value
            FROM "Order" o
            LEFT JOIN "OrderLineItem" li
                   ON li."orderId" = o.id AND li."deletedAt" IS NULL
            WHERE o."organizationId" = $1
              AND o."deletedAt" IS NULL
            GROUP BY o.id
            ORDER BY o.deadline ASC
        """, organization_id)

        # ── 2. Stage progress per order+line-item (bottleneck analysis) ──
        stage_progress = await conn.fetch("""
            SELECT
                o.id              AS order_id,
                o."buyerName",
                o."poNumber",
                os.name           AS stage_name,
                os.sequence,
                os."isFinal",
                li.id             AS line_item_id,
                li."styleName",
                li."totalQty",
                COALESCE(SUM(spl.quantity), 0) AS cumulative_units
            FROM "Order" o
            JOIN "OrderLineItem" li
                  ON li."orderId" = o.id AND li."deletedAt" IS NULL
            JOIN "OrderStage" os
                  ON os."orderId" = o.id
            LEFT JOIN "StageProgressLog" spl
                  ON spl."orderStageId" = os.id
                 AND spl."orderLineItemId" = li.id
            WHERE o."organizationId" = $1
              AND o."deletedAt" IS NULL
            GROUP BY o.id, o."buyerName", o."poNumber",
                     os.name, os.sequence, os."isFinal",
                     li.id, li."styleName", li."totalQty"
            ORDER BY o.id, li.id, os.sequence
        """, organization_id)

        # ── 3. Recent progress logs (last 30 days, capped at 200) ──
        recent_logs = await conn.fetch("""
            SELECT
                os.name           AS stage_name,
                spl.quantity,
                spl."loggedAt",
                spl."defectRate",
                o."buyerName",
                o."poNumber"
            FROM "StageProgressLog" spl
            JOIN "OrderStage" os ON os.id = spl."orderStageId"
            JOIN "Order" o       ON o.id  = os."orderId"
            WHERE o."organizationId" = $1
              AND spl."loggedAt" > NOW() - INTERVAL '30 days'
            ORDER BY spl."loggedAt" DESC
            LIMIT 200
        """, organization_id)

        # ── 4. Fabric inventory ──
        fabric = await conn.fetch("""
            SELECT "fabricType", gsm, color, "quantityMeters"
            FROM "FabricInventoryItem"
            WHERE "organizationId" = $1
              AND "deletedAt" IS NULL
            ORDER BY "quantityMeters" ASC
        """, organization_id)

        # ── 5. Delivery history (last 90 days) with computed status ──
        delivery_history = await conn.fetch("""
            SELECT
                o."buyerName",
                o."poNumber",
                o.deadline,
                o."createdAt",
                COALESCE(MAX(spl."loggedAt"), NULL) AS last_activity,
                CASE
                    WHEN EXISTS (
                        SELECT 1
                        FROM "OrderStage" os2
                        JOIN "StageProgressLog" spl2 ON spl2."orderStageId" = os2.id
                        WHERE os2."orderId" = o.id AND os2."isFinal" = true
                    ) THEN 'SHIPPED'
                    WHEN o.deadline < NOW() THEN 'OVERDUE'
                    WHEN o.deadline < NOW() + INTERVAL '3 days' THEN 'AT_RISK'
                    ELSE 'ON_TRACK'
                END AS status
            FROM "Order" o
            LEFT JOIN "OrderStage" os       ON os."orderId" = o.id
            LEFT JOIN "StageProgressLog" spl ON spl."orderStageId" = os.id
            WHERE o."organizationId" = $1
              AND o."deletedAt" IS NULL
              AND o."createdAt" > NOW() - INTERVAL '90 days'
            GROUP BY o.id
        """, organization_id)

    return {
        "orders": [dict(r) for r in orders],
        "stage_progress": [dict(r) for r in stage_progress],
        "recent_logs": [dict(r) for r in recent_logs],
        "fabric": [dict(r) for r in fabric],
        "delivery_history": [dict(r) for r in delivery_history],
        "fetched_at": datetime.utcnow().isoformat(),
    }
