from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.alert import Alert
from app.models.user import User
from app.schemas.alert import AlertResponse
from app.auth.current_user import get_current_user, require_operator


router = APIRouter(
    prefix="/alerts",
    tags=["Alerts"]
)


# ==========================================
# GET ALL ALERTS
# ==========================================

@router.get(
    "/",
    response_model=list[AlertResponse]
)
def get_alerts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    alerts = (
        db.query(Alert)
        .order_by(Alert.created_at.desc(), Alert.id.desc())
        .all()
    )

    return alerts

@router.patch("/{alert_id}/resolve", response_model=AlertResponse)
def resolve_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_operator),
):
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(404, "Alert not found")
    alert.status = "Resolved"
    db.commit()
    db.refresh(alert)
    return alert
