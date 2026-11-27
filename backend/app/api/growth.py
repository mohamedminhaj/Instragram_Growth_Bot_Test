from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_account
from app.database import get_db
from app.models.user import User
from app.services import growth_service

router = APIRouter(prefix="/api/growth", tags=["growth"])


@router.get("/recommendations")
def recommendations(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_account(account_id, db, user)
    return growth_service.recommendations(db, account_id)
