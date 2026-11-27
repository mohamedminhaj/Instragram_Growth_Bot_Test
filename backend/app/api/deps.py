from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.account import InstagramAccount
from app.models.user import User
from app.utils.security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)
) -> User:
    if not creds:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    username = decode_access_token(creds.credentials)
    user = db.query(User).filter(User.username == username).first() if username else None
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    return user


def get_owned_account(account_id: int, db: Session, user: User) -> InstagramAccount:
    acc = db.get(InstagramAccount, account_id)
    if not acc or acc.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")
    return acc
