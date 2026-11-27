"""Real Growth Engine: pulls REAL statistics from the official Instagram API and stores
them in follower_metrics / content_metrics. Never touches simulation tables."""
from __future__ import annotations

from datetime import timedelta, timezone

from sqlalchemy.orm import Session

from app.database import utcnow
from app.models.account import InstagramAccount
from app.models.follower_metric import ContentMetric, FollowerMetric
from app.services.instagram_service import InstagramAPIError, InstagramClient
from app.utils.logger import get_logger
from app.utils.security import decrypt_secret, encrypt_secret

log = get_logger("engine.real")


class SyncError(Exception):
    pass


def client_for(account: InstagramAccount) -> InstagramClient:
    if not account.is_api_connected:
        raise SyncError("Account is not connected to the Instagram API (manual mode).")
    token = decrypt_secret(account.access_token_encrypted or "")
    if not token:
        raise SyncError("Stored access token could not be decrypted — reconnect the account.")
    return InstagramClient(token)


def sync_account(db: Session, account: InstagramAccount, client: InstagramClient | None = None) -> dict:
    client = client or client_for(account)
    try:
        profile = client.get_profile()
        media = client.get_media()
    except InstagramAPIError as e:
        account.last_sync_error = str(e)
        db.commit()
        raise SyncError(str(e)) from e

    account.username = profile.username
    account.account_type = profile.account_type
    account.ig_user_id = profile.ig_user_id

    if profile.followers_count is not None:
        db.add(
            FollowerMetric(
                account_id=account.id,
                follower_count=profile.followers_count,
                following_count=profile.follows_count,
                media_count=profile.media_count,
                source="api",
            )
        )

    existing = {c.post_id: c for c in db.query(ContentMetric).filter(ContentMetric.account_id == account.id)}
    for m in media:
        row = existing.get(m.id) or ContentMetric(account_id=account.id, post_id=m.id, source="api")
        row.media_type, row.caption, row.permalink = m.media_type, m.caption, m.permalink
        row.likes, row.comments, row.posted_at = m.like_count, m.comments_count, m.timestamp
        db.add(row)

    _maybe_refresh_token(account, client)
    account.last_synced_at = utcnow()
    account.last_sync_error = None
    db.commit()
    log.info("synced @%s: %s followers, %s media", profile.username, profile.followers_count, len(media))
    return {"followers": profile.followers_count, "media_synced": len(media)}


def _maybe_refresh_token(account: InstagramAccount, client: InstagramClient) -> None:
    """Long-lived tokens last ~60 days; refresh when <10 days remain."""
    exp = account.token_expires_at
    if exp and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp and exp - utcnow() > timedelta(days=10):
        return
    try:
        token, expires_in = client.refresh_token()
    except InstagramAPIError as e:
        log.warning("token refresh failed for account %s: %s", account.id, e)
        return
    account.access_token_encrypted = encrypt_secret(token)
    account.token_expires_at = utcnow() + timedelta(seconds=expires_in) if expires_in else None
