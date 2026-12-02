from anyio import from_thread
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, WebSocket
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.noise_reading import NoiseReading
from app.models.sensor import Sensor
from app.models.alert import Alert
from app.models.user import User

from app.schemas.noise_reading import (
    NoiseReadingCreate,
    NoiseReadingResponse
)

from app.auth.current_user import get_current_user, require_operator
from app.notifications import send_alert_email, send_alert_sms
from app.reading_stream import publish_reading, stream_readings


router = APIRouter(
    prefix="/readings",
    tags=["Noise Readings"]
)


# ==========================================
# CREATE NOISE READING
# ==========================================

@router.post(
    "/",
    response_model=NoiseReadingResponse,
    status_code=201
)
def create_reading(
    reading: NoiseReadingCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_operator)
):

    # Find sensor

    sensor = db.query(Sensor).filter(
        Sensor.id == reading.sensor_id
    ).first()

    if not sensor:
        raise HTTPException(
            status_code=404,
            detail="Sensor not found"
        )


    # Create reading

    new_reading = NoiseReading(
        sensor_id=reading.sensor_id,
        noise_level=reading.noise_level
    )

    db.add(new_reading)


    # Update current sensor noise

    sensor.current_noise = reading.noise_level
    sensor.status = "Online"


    # ==========================================
    # CHECK NOISE THRESHOLD
    # ==========================================

    alert = None
    notification_message = None
    if reading.noise_level > sensor.noise_threshold:

        alert = Alert(
            sensor_id=sensor.id,
            noise_level=reading.noise_level,
            threshold=sensor.noise_threshold,
            message=(
                f"Noise level {reading.noise_level} dB "
                f"exceeded threshold of "
                f"{sensor.noise_threshold} dB"
            ),
            status="Active"
        )

        db.add(alert)
        notification_message = f"SilentGuard alert: {sensor.name}. {alert.message}."


    # Save everything

    db.flush()
    alert_id = alert.id if alert is not None else None
    db.refresh(new_reading)
    saved_reading = NoiseReadingResponse.model_validate(new_reading)
    db.commit()

    from_thread.run(publish_reading, saved_reading.model_dump(mode="json"))
    if alert_id is not None and notification_message is not None:
        background_tasks.add_task(send_alert_email, alert_id, notification_message)
        background_tasks.add_task(send_alert_sms, notification_message)

    return saved_reading


@router.websocket("/ws/{sensor_id}")
async def reading_websocket(socket: WebSocket, sensor_id: int):
    await stream_readings(socket, sensor_id)


# ==========================================
# GET READINGS FOR SENSOR
# ==========================================

@router.get(
    "/{sensor_id}",
    response_model=list[NoiseReadingResponse]
)
def get_readings(
    sensor_id: int,
    limit: int | None = Query(None, ge=1, le=5000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Check sensor exists

    sensor = db.query(Sensor).filter(
        Sensor.id == sensor_id
    ).first()

    if not sensor:
        raise HTTPException(
            status_code=404,
            detail="Sensor not found"
        )


    # Get readings

    readings = db.query(NoiseReading).filter(NoiseReading.sensor_id == sensor_id)
    if limit is not None:
        latest = readings.order_by(NoiseReading.recorded_at.desc(), NoiseReading.id.desc()).limit(limit)
        return list(reversed(latest.all()))
    return readings.order_by(NoiseReading.recorded_at, NoiseReading.id).all()
