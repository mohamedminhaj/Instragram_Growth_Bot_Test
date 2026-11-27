import httpx
import pytest

from app.engines import real_growth_engine
from app.models.account import InstagramAccount
from app.models.follower_metric import ContentMetric, FollowerMetric
from app.models.user import User
from app.services.instagram_service import InstagramAPIError, InstagramClient
from app.utils.security import encrypt_secret


def fake_api(request: httpx.Request) -> httpx.Response:
    path = request.url.path
    if path.endswith("/me"):
        return httpx.Response(200, json={"user_id": "1789", "username": "creator_x", "account_type": "MEDIA_CREATOR",
                                         "followers_count": 1250, "follows_count": 300, "media_count": 2})
    if path.endswith("/me/media"):
        return httpx.Response(200, json={"data": [
            {"id": "m1", "caption": "hi #a", "media_type": "VIDEO", "media_product_type": "REELS",
             "timestamp": "2026-11-20T10:00:00+0000", "like_count": 50, "comments_count": 4},
            {"id": "m2", "caption": None, "media_type": "IMAGE", "media_product_type": "FEED",
             "timestamp": "2026-11-21T10:00:00+0000", "like_count": 20, "comments_count": 1},
        ]})
    if path.endswith("/refresh_access_token"):
        return httpx.Response(200, json={"access_token": "new-token-xyz", "expires_in": 5184000})
    return httpx.Response(404, json={"error": {"message": "not found"}})


def make_client(handler=fake_api) -> InstagramClient:
    return InstagramClient("tok", client=httpx.Client(transport=httpx.MockTransport(handler)))


def test_profile_and_media_parsing():
    c = make_client()
    p = c.get_profile()
    assert p.account_type == "creator" and p.followers_count == 1250
    media = c.get_media()
    assert [m.media_type for m in media] == ["REEL", "IMAGE"]


def test_api_error_raised():
    c = make_client(lambda r: httpx.Response(400, json={"error": {"message": "Invalid OAuth access token"}}))
    with pytest.raises(InstagramAPIError, match="Invalid OAuth"):
        c.get_profile()


def test_sync_writes_only_real_tables(db):
    u = User(username="u", password_hash="x")
    db.add(u)
    db.flush()
    acc = InstagramAccount(owner_id=u.id, username="old", connection_mode="api",
                           access_token_encrypted=encrypt_secret("tok"))
    db.add(acc)
    db.commit()
    result = real_growth_engine.sync_account(db, acc, client=make_client())
    assert result == {"followers": 1250, "media_synced": 2}
    assert acc.username == "creator_x" and acc.account_type == "creator"
    assert db.query(FollowerMetric).count() == 1
    assert db.query(ContentMetric).count() == 2
    # re-sync upserts content rather than duplicating
    real_growth_engine.sync_account(db, acc, client=make_client())
    assert db.query(ContentMetric).count() == 2
    assert db.query(FollowerMetric).count() == 2


def test_manual_account_cannot_sync(db):
    acc = InstagramAccount(owner_id=1, username="p", connection_mode="manual")
    with pytest.raises(real_growth_engine.SyncError):
        real_growth_engine.client_for(acc)
