"""Content analysis: hashtags, posting times, caption patterns (REAL data only)."""
from __future__ import annotations

import re
from collections import defaultdict
from datetime import timezone

from sqlalchemy.orm import Session

from app.models.follower_metric import ContentMetric

HASHTAG_RE = re.compile(r"#(\w+)", re.UNICODE)
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def extract_hashtags(caption: str | None) -> list[str]:
    return [h.lower() for h in HASHTAG_RE.findall(caption or "")]


def _eng(p: ContentMetric) -> int:
    return p.likes + p.comments


def hashtag_performance(posts: list[ContentMetric], min_uses: int = 1) -> list[dict]:
    stats: dict[str, list[int]] = defaultdict(list)
    for p in posts:
        for tag in set(extract_hashtags(p.caption)):
            stats[tag].append(_eng(p))
    rows = [
        {"hashtag": f"#{t}", "uses": len(v), "avg_engagement": round(sum(v) / len(v), 1)}
        for t, v in stats.items() if len(v) >= min_uses
    ]
    return sorted(rows, key=lambda r: (-r["avg_engagement"], -r["uses"]))


def posting_time_performance(posts: list[ContentMetric]) -> dict:
    by_day: dict[int, list[int]] = defaultdict(list)
    by_hour: dict[int, list[int]] = defaultdict(list)
    for p in posts:
        ts = p.posted_at if p.posted_at.tzinfo else p.posted_at.replace(tzinfo=timezone.utc)
        by_day[ts.weekday()].append(_eng(p))
        by_hour[ts.hour].append(_eng(p))
    return {
        "by_weekday": [
            {"day": WEEKDAYS[d], "posts": len(by_day[d]),
             "avg_engagement": round(sum(by_day[d]) / len(by_day[d]), 1) if by_day[d] else 0}
            for d in range(7)
        ],
        "by_hour": [
            {"hour": h, "posts": len(by_hour[h]),
             "avg_engagement": round(sum(by_hour[h]) / len(by_hour[h]), 1) if by_hour[h] else 0}
            for h in range(24)
        ],
    }


def caption_length_performance(posts: list[ContentMetric]) -> list[dict]:
    buckets = {"short (<50)": [], "medium (50-200)": [], "long (>200)": []}
    for p in posts:
        n = len(p.caption or "")
        key = "short (<50)" if n < 50 else "medium (50-200)" if n <= 200 else "long (>200)"
        buckets[key].append(_eng(p))
    return [{"bucket": k, "posts": len(v), "avg_engagement": round(sum(v) / len(v), 1) if v else 0}
            for k, v in buckets.items()]


def load_posts(db: Session, account_id: int) -> list[ContentMetric]:
    return db.query(ContentMetric).filter(ContentMetric.account_id == account_id).all()
