"""
Context builder — converts raw DB rows into a dense, structured text block
that is injected into every LLM message as the single source of truth.
"""

from datetime import datetime, timezone


def build_context(data: dict) -> str:
    """
    Converts the dict returned by fetch_org_context() into a compact text
    block the LLM is instructed to treat as its ONLY data source.
    """
    now = datetime.now(timezone.utc)
    lines: list[str] = []
    lines.append(f"CURRENT_DATE: {now.strftime('%Y-%m-%d')}")
    lines.append(f"DATA_AS_OF: {data['fetched_at']}")
    lines.append("")

    # ── Orders summary ──
    orders = data["orders"]
    lines.append(f"TOTAL_ACTIVE_ORDERS: {len(orders)}")

    total_value = 0.0
    total_units = 0
    for o in orders:
        total_value += float(o.get("order_value") or 0)
        total_units += int(o.get("total_units") or 0)
    lines.append(f"TOTAL_ORDER_VALUE: ${total_value:,.2f}")
    lines.append(f"TOTAL_UNITS: {total_units}")
    lines.append("")

    lines.append("ORDERS:")
    for o in orders:
        deadline = o.get("deadline")
        if isinstance(deadline, str):
            deadline = datetime.fromisoformat(deadline)
        if deadline is not None:
            # Make deadline offset-aware if it isn't already
            if deadline.tzinfo is None:
                deadline = deadline.replace(tzinfo=timezone.utc)
            days_left = (deadline - now).days
            status = "OVERDUE" if days_left < 0 else ("AT_RISK" if days_left <= 3 else "ON_TRACK")
            deadline_str = deadline.strftime("%Y-%m-%d")
        else:
            days_left = "N/A"
            status = "UNKNOWN"
            deadline_str = "N/A"

        lines.append(
            f"  - PO:{o.get('poNumber') or 'N/A'} | Buyer:{o['buyerName']} | "
            f"Units:{int(o.get('total_units') or 0)} | "
            f"Value:${float(o.get('order_value') or 0):,.2f} | "
            f"Deadline:{deadline_str} | DaysLeft:{days_left} | Status:{status}"
        )
    lines.append("")

    # ── Stage distribution (bottleneck analysis) ──
    # Group by (order_id, line_item_id) then compute units-at-stage
    lines.append("PRODUCTION_STAGE_DISTRIBUTION:")
    stage_totals: dict[str, dict] = {}

    # Group rows by (order_id, line_item_id)
    groups: dict[tuple[str, str], list[dict]] = {}
    for row in data["stage_progress"]:
        key = (row["order_id"], row["line_item_id"])
        groups.setdefault(key, []).append(row)

    for _key, rows in groups.items():
        sorted_rows = sorted(rows, key=lambda r: r["sequence"])
        for i, row in enumerate(sorted_rows):
            stage = row["stage_name"]
            cumulative = int(row.get("cumulative_units") or 0)
            next_cumulative = (
                int(sorted_rows[i + 1].get("cumulative_units") or 0)
                if i + 1 < len(sorted_rows) else 0
            )
            currently_at = max(0, cumulative - next_cumulative)

            if stage not in stage_totals:
                stage_totals[stage] = {
                    "currently_at": 0,
                    "sequence": row["sequence"],
                }
            stage_totals[stage]["currently_at"] += currently_at

    sorted_stages = sorted(stage_totals.items(), key=lambda x: x[1]["sequence"])
    for stage, vals in sorted_stages:
        lines.append(f"  - {stage}: {vals['currently_at']} units currently here")
    lines.append("")

    # ── Delivery performance ──
    delivery = data["delivery_history"]
    shipped = [o for o in delivery if o.get("status") == "SHIPPED"]
    overdue = [o for o in delivery if o.get("status") == "OVERDUE"]
    on_track = [o for o in delivery if o.get("status") == "ON_TRACK"]
    at_risk = [o for o in delivery if o.get("status") == "AT_RISK"]

    lines.append("DELIVERY_PERFORMANCE_LAST_90_DAYS:")
    lines.append(f"  Total orders tracked: {len(delivery)}")
    lines.append(f"  Shipped on time: {len(shipped)}")
    lines.append(f"  Currently overdue: {len(overdue)}")
    lines.append(f"  At risk (<=3 days): {len(at_risk)}")
    lines.append(f"  On track: {len(on_track)}")
    if len(delivery) > 0:
        on_time_rate = round(
            (len(shipped) + len(on_track)) / len(delivery) * 100, 1
        )
        lines.append(f"  On-time rate: {on_time_rate}%")
    lines.append("")

    # ── Fabric inventory ──
    fabric = data["fabric"]
    low_stock = [
        f for f in fabric
        if float(f.get("quantityMeters") or 0) < 50
    ]
    lines.append("FABRIC_INVENTORY:")
    lines.append(f"  Total fabric types tracked: {len(fabric)}")
    lines.append(f"  Low stock alerts (<50m): {len(low_stock)}")
    if low_stock:
        for f in low_stock:
            lines.append(
                f"  - LOW STOCK: {f['fabricType']} | "
                f"GSM:{f.get('gsm') or 'N/A'} | "
                f"Color:{f.get('color') or 'N/A'} | "
                f"{float(f.get('quantityMeters') or 0):.1f}m remaining"
            )
    lines.append("")

    # ── Recent defect rates ──
    defect_logs = [
        r for r in data["recent_logs"]
        if r.get("defectRate") and float(r["defectRate"]) > 0
    ]
    if defect_logs:
        lines.append("RECENT_DEFECT_RATES:")
        for log in defect_logs[:10]:
            lines.append(
                f"  - {log['stage_name']} | PO:{log.get('poNumber') or 'N/A'} | "
                f"Defect:{float(log['defectRate']):.1f}%"
            )
        lines.append("")

    return "\n".join(lines)
