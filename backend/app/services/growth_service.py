"""Turns real analytics into concrete, explainable growth recommendations."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.services import analytics_service, content_service

MIN_POSTS = 5


def recommendations(db: Session, account_id: int) -> dict:
    posts = content_service.load_posts(db, account_id)
    if len(posts) < MIN_POSTS:
        return {
            "ready": False,
            "message": f"Add at least {MIN_POSTS} posts (manually or via API sync) to get recommendations. "
                       f"Currently {len(posts)}.",
            "items": [],
        }

    items: list[dict] = []
    summary = analytics_service.content_summary(db, account_id)
    times = content_service.posting_time_performance(posts)
    tags = content_service.hashtag_performance(posts, min_uses=2)
    lengths = content_service.caption_length_performance(posts)

    types = summary["by_media_type"]
    if len(types) > 1:
        best, worst = types[0], types[-1]
        if worst["avg_engagement"] and best["avg_engagement"] > worst["avg_engagement"] * 1.2:
            items.append({
                "category": "format",
                "title": f"Post more {best['media_type'].replace('_', ' ').lower()} content",
                "detail": f"{best['media_type']} averages {best['avg_engagement']} interactions vs "
                          f"{worst['avg_engagement']} for {worst['media_type']}.",
            })

    days = [d for d in times["by_weekday"] if d["posts"]]
    if len(days) >= 2:
        top_day = max(days, key=lambda d: d["avg_engagement"])
        items.append({"category": "timing", "title": f"Prioritise {top_day['day']}",
                      "detail": f"{top_day['day']} posts average {top_day['avg_engagement']} interactions."})
    hours = sorted([h for h in times["by_hour"] if h["posts"]], key=lambda h: -h["avg_engagement"])[:3]
    if hours:
        hrs = ", ".join(f"{h['hour']:02d}:00" for h in hours)
        items.append({"category": "timing", "title": "Best posting hours (UTC)",
                      "detail": f"Your strongest hours so far: {hrs}."})

    if tags:
        top_tags = " ".join(t["hashtag"] for t in tags[:8])
        items.append({"category": "hashtags", "title": "Reuse your best-performing hashtags",
                      "detail": f"Used 2+ times with highest engagement: {top_tags}"})
        weak = [t["hashtag"] for t in tags[-3:] if t["avg_engagement"] < tags[0]["avg_engagement"] * 0.5]
        if weak:
            items.append({"category": "hashtags", "title": "Consider dropping weak hashtags",
                          "detail": "Lowest performers: " + " ".join(weak)})

    filled = [b for b in lengths if b["posts"]]
    if len(filled) > 1:
        b = max(filled, key=lambda x: x["avg_engagement"])
        items.append({"category": "captions", "title": f"Captions perform best when {b['bucket']}",
                      "detail": f"{b['posts']} posts in that range average {b['avg_engagement']} interactions."})

    if summary["avg_engagement_rate"] is not None:
        rate = summary["avg_engagement_rate"]
        verdict = "healthy" if rate >= 3 else "below the ~3% many creators aim for"
        items.append({"category": "engagement", "title": f"Average engagement rate: {rate}%",
                      "detail": f"That is {verdict}. Reply to comments within the first hour and use "
                                "questions/CTAs in captions to lift it."})

    return {"ready": True, "message": "", "items": items, "hashtags": tags[:15], "posting_times": times,
            "caption_lengths": lengths}
