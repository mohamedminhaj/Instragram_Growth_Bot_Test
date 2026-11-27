"""Analytics over REAL data (follower_metrics, content_metrics)."""
from __future__ import annotations

from datetime import timedelta

from sqlalchemy.orm import Session

from app.database import utcnow
from app.models.follower_metric import ContentMetric, FollowerMetric


def follower_history(db: Session, account_id: int, days: int = 30) -> list[FollowerMetric]:
    since = utcnow() - timedelta(days=days)
    return (
        db.query(FollowerMetric)
        .filter(FollowerMetric.account_id == account_id, FollowerMetric.recorded_at >= since)
        .order_by(FollowerMetric.recorded_at)
        .all()
    )


def latest_followers(db: Session, account_id: int) -> FollowerMetric | None:
    return (
        db.query(FollowerMetric)
        .filter(FollowerMetric.account_id == account_id)
        .order_by(FollowerMetric.recorded_at.desc(), FollowerMetric.id.desc())
        .first()
    )


def growth_delta(db: Session, account_id: int, days: int) -> int | None:
    """Change in real followers over the last `days` (None if not enough data)."""
    latest = latest_followers(db, account_id)
    if not latest:
        return None
    cutoff = utcnow() - timedelta(days=days)
    baseline = (
        db.query(FollowerMetric)
        .filter(FollowerMetric.account_id == account_id, FollowerMetric.recorded_at <= cutoff)
        .order_by(FollowerMetric.recorded_at.desc())
        .first()
    ) or (
        db.query(FollowerMetric)
        .filter(FollowerMetric.account_id == account_id)
        .order_by(FollowerMetric.recorded_at)
        .first()
    )
    if not baseline or baseline.id == latest.id:
        return None
    return latest.follower_count - baseline.follower_count


def engagement_rate(post: ContentMetric, followers: int | None) -> float | None:
    if not followers:
        return None
    return round((post.likes + post.comments) / followers * 100, 2)


def content_summary(db: Session, account_id: int) -> dict:
    posts = db.query(ContentMetric).filter(ContentMetric.account_id == account_id).all()
    latest = latest_followers(db, account_id)
    followers = latest.follower_count if latest else None
    if not posts:
        return {"post_count": 0, "followers": followers, "avg_likes": 0, "avg_comments": 0,
                "avg_engagement_rate": None, "by_media_type": [], "top_posts": []}

    n = len(posts)
    by_type: dict[str, list[ContentMetric]] = {}
    for p in posts:
        by_type.setdefault(p.media_type, []).append(p)

    def avg_eng(ps: list[ContentMetric]) -> float:
        return round(sum(p.likes + p.comments for p in ps) / len(ps), 1)

    top = sorted(posts, key=lambda p: p.likes + p.comments, reverse=True)[:5]
    rates = [r for p in posts if (r := engagement_rate(p, followers)) is not None]
    return {
        "post_count": n,
        "followers": followers,
        "avg_likes": round(sum(p.likes for p in posts) / n, 1),
        "avg_comments": round(sum(p.comments for p in posts) / n, 1),
        "avg_engagement_rate": round(sum(rates) / len(rates), 2) if rates else None,
        "by_media_type": [
            {"media_type": t, "count": len(ps), "avg_engagement": avg_eng(ps)}
            for t, ps in sorted(by_type.items(), key=lambda kv: -avg_eng(kv[1]))
        ],
        "top_posts": [
            {"post_id": p.post_id, "media_type": p.media_type, "caption": (p.caption or "")[:140],
             "permalink": p.permalink, "likes": p.likes, "comments": p.comments,
             "engagement_rate": engagement_rate(p, followers), "posted_at": p.posted_at}
            for p in top
        ],
    }
