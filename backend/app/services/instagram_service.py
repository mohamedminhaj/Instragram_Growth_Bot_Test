"""Thin client for the official Instagram API with Instagram Login.

Works only for Creator / Business accounts with a valid access token generated through
an app registered at developers.facebook.com. No scraping, no unofficial endpoints.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

import httpx

from app.config import settings

PROFILE_FIELDS = "user_id,username,account_type,followers_count,follows_count,media_count"
MEDIA_FIELDS = "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count"


class InstagramAPIError(Exception):
    pass


@dataclass
class Profile:
    ig_user_id: str
    username: str
    account_type: str
    followers_count: int | None
    follows_count: int | None
    media_count: int | None


@dataclass
class Media:
    id: str
    caption: str | None
    media_type: str
    permalink: str | None
    timestamp: datetime
    like_count: int
    comments_count: int


class InstagramClient:
    def __init__(self, access_token: str, *, client: httpx.Client | None = None):
        self.token = access_token
        self.base = f"{settings.instagram_graph_url}/{settings.instagram_api_version}"
        self._client = client or httpx.Client(timeout=20)

    def _get(self, url: str, params: dict) -> dict:
        params = {**params, "access_token": self.token}
        try:
            resp = self._client.get(url, params=params)
        except httpx.HTTPError as e:
            raise InstagramAPIError(f"network error: {e}") from e
        data = resp.json() if resp.content else {}
        if resp.status_code != 200 or "error" in data:
            msg = data.get("error", {}).get("message", resp.text[:200])
            raise InstagramAPIError(f"Instagram API {resp.status_code}: {msg}")
        return data

    def get_profile(self) -> Profile:
        d = self._get(f"{self.base}/me", {"fields": PROFILE_FIELDS})
        return Profile(
            ig_user_id=str(d.get("user_id") or d.get("id")),
            username=d["username"],
            account_type=_map_account_type(d.get("account_type")),
            followers_count=d.get("followers_count"),
            follows_count=d.get("follows_count"),
            media_count=d.get("media_count"),
        )

    def get_media(self, limit: int = 50, max_pages: int = 4) -> list[Media]:
        items: list[Media] = []
        url, params = f"{self.base}/me/media", {"fields": MEDIA_FIELDS, "limit": min(limit, 100)}
        for _ in range(max_pages):
            d = self._get(url, params)
            for m in d.get("data", []):
                mtype = "REEL" if m.get("media_product_type") == "REELS" else m.get("media_type", "IMAGE")
                items.append(
                    Media(
                        id=m["id"],
                        caption=m.get("caption"),
                        media_type=mtype,
                        permalink=m.get("permalink"),
                        timestamp=datetime.fromisoformat(m["timestamp"].replace("+0000", "+00:00")),
                        like_count=m.get("like_count", 0) or 0,
                        comments_count=m.get("comments_count", 0) or 0,
                    )
                )
            nxt = d.get("paging", {}).get("next")
            if not nxt or len(items) >= limit:
                break
            url, params = nxt, {}
        return items[:limit]

    def refresh_token(self) -> tuple[str, int]:
        d = self._get(f"{settings.instagram_graph_url}/refresh_access_token", {"grant_type": "ig_refresh_token"})
        return d["access_token"], int(d.get("expires_in", 0))


def _map_account_type(value: str | None) -> str:
    return {"BUSINESS": "business", "MEDIA_CREATOR": "creator", "CREATOR": "creator"}.get(value or "", "personal")
