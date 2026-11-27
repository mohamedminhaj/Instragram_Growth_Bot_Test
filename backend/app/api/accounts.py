from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_account
from app.database import get_db
from app.engines import real_growth_engine
from app.models.account import InstagramAccount
from app.models.user import User
from app.schemas.account import AccountConnect, AccountCreate, AccountOut, AccountUpdate
from app.schemas.common import Message
from app.services import analytics_service
from app.services.instagram_service import InstagramAPIError, InstagramClient
from app.utils.logger import get_logger
from app.utils.security import encrypt_secret
from app.workers.activity import log_activity

router = APIRouter(prefix="/api/accounts", tags=["accounts"])
log = get_logger("api.accounts")


def to_out(db: Session, acc: InstagramAccount) -> AccountOut:
    out = AccountOut.model_validate(acc)
    latest = analytics_service.latest_followers(db, acc.id)
    out.latest_follower_count = latest.follower_count if latest else None
    return out


@router.get("", response_model=list[AccountOut])
def list_accounts(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    accs = db.query(InstagramAccount).filter(InstagramAccount.owner_id == user.id).order_by(InstagramAccount.id).all()
    return [to_out(db, a) for a in accs]


@router.post("", response_model=AccountOut, status_code=201)
def create_manual_account(body: AccountCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Add an account tracked manually (works for Personal accounts)."""
    acc = InstagramAccount(owner_id=user.id, username=body.username, account_type=body.account_type,
                           connection_mode="manual")
    db.add(acc)
    db.commit()
    log_activity(db, user.id, f"Added manual account @{acc.username}", category="real")
    return to_out(db, acc)


@router.post("/connect", response_model=AccountOut, status_code=201)
def connect_account(body: AccountConnect, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Connect a Creator/Business account through the official Instagram API."""
    try:
        profile = InstagramClient(body.access_token).get_profile()
    except InstagramAPIError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Could not verify token: {e}") from e
    if profile.account_type == "personal":
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "This is a Personal account. Switch it to Creator or Business in the Instagram app "
                            "to use the official API, or add it as a manual account.")

    acc = (
        db.query(InstagramAccount)
        .filter(InstagramAccount.owner_id == user.id, InstagramAccount.ig_user_id == profile.ig_user_id)
        .first()
    ) or db.query(InstagramAccount).filter(
        InstagramAccount.owner_id == user.id, InstagramAccount.username == profile.username
    ).first() or InstagramAccount(owner_id=user.id, username=profile.username)
    acc.account_type = profile.account_type
    acc.ig_user_id = profile.ig_user_id
    acc.connection_mode = "api"
    acc.access_token_encrypted = encrypt_secret(body.access_token)
    db.add(acc)
    db.commit()
    log_activity(db, user.id, f"Connected @{acc.username} via Instagram API", category="real")
    try:
        real_growth_engine.sync_account(db, acc)
    except real_growth_engine.SyncError as e:
        log.warning("initial sync failed: %s", e)
    return to_out(db, acc)


@router.post("/{account_id}/sync")
def sync_account(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    acc = get_owned_account(account_id, db, user)
    try:
        result = real_growth_engine.sync_account(db, acc)
    except real_growth_engine.SyncError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(e)) from e
    log_activity(db, user.id, f"Synced @{acc.username}: {result['followers']} followers", category="real")
    return result


@router.patch("/{account_id}", response_model=AccountOut)
def update_account(account_id: int, body: AccountUpdate, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    acc = get_owned_account(account_id, db, user)
    if body.account_type and acc.connection_mode == "manual":
        acc.account_type = body.account_type
    db.commit()
    return to_out(db, acc)


@router.post("/{account_id}/disconnect", response_model=AccountOut)
def disconnect(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    acc = get_owned_account(account_id, db, user)
    acc.access_token_encrypted = None
    acc.connection_mode = "manual"
    db.commit()
    log_activity(db, user.id, f"Disconnected API for @{acc.username}", category="real")
    return to_out(db, acc)


@router.delete("/{account_id}", response_model=Message)
def delete_account(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    acc = get_owned_account(account_id, db, user)
    db.delete(acc)
    db.commit()
    return Message(message="Account deleted")
