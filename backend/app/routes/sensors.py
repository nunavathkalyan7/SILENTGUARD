from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.alert import Alert
from app.models.noise_reading import NoiseReading

from app.database import get_db
from app.models.sensor import Sensor
from app.schemas.sensor import (
    SensorCreate,
    SensorUpdate,
    SensorResponse
)
from app.auth.current_user import get_current_user, require_operator
from app.models.user import User


router = APIRouter(
    prefix="/sensors",
    tags=["Sensors"]
)


# ==========================================
# CREATE SENSOR
# ==========================================

@router.post(
    "/",
    response_model=SensorResponse,
    status_code=201
)
def create_sensor(
    sensor: SensorCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_operator)
):
    new_sensor = Sensor(
        name=sensor.name,
        location=sensor.location,
        latitude=sensor.latitude,
        longitude=sensor.longitude,
        noise_threshold=sensor.noise_threshold,
        status="Offline",
        current_noise=0
    )

    db.add(new_sensor)
    db.commit()
    db.refresh(new_sensor)

    return new_sensor


# ==========================================
# GET ALL SENSORS
# ==========================================

@router.get(
    "/",
    response_model=list[SensorResponse]
)
def get_sensors(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    sensors = db.query(Sensor).order_by(Sensor.id).all()

    return sensors


# ==========================================
# GET ONE SENSOR
# ==========================================

@router.get(
    "/{sensor_id}",
    response_model=SensorResponse
)
def get_sensor(
    sensor_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    sensor = db.query(Sensor).filter(
        Sensor.id == sensor_id
    ).first()

    if not sensor:
        raise HTTPException(
            status_code=404,
            detail="Sensor not found"
        )

    return sensor
# ==========================================
# UPDATE SENSOR
# ==========================================

@router.put(
    "/{sensor_id}",
    response_model=SensorResponse
)
def update_sensor(
    sensor_id: int,
    sensor_data: SensorUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_operator)
):
    sensor = db.query(Sensor).filter(
        Sensor.id == sensor_id
    ).first()

    if not sensor:
        raise HTTPException(
            status_code=404,
            detail="Sensor not found"
        )

    sensor.name = sensor_data.name
    sensor.location = sensor_data.location
    sensor.latitude = sensor_data.latitude
    sensor.longitude = sensor_data.longitude
    for field in ('noise_threshold', 'status', 'current_noise'):
        if (value := getattr(sensor_data, field)) is not None:
            setattr(sensor, field, value)

    db.commit()
    db.refresh(sensor)

    return sensor

# ==========================================
# DELETE SENSOR
# ==========================================

@router.delete(
    "/{sensor_id}"
)
def delete_sensor(
    sensor_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_operator)
):
    sensor = db.query(Sensor).filter(
        Sensor.id == sensor_id
    ).first()

    if not sensor:
        raise HTTPException(
            status_code=404,
            detail="Sensor not found"
        )

    if any(db.scalar(select(model.id).where(model.sensor_id == sensor_id).limit(1))
           is not None for model in (NoiseReading, Alert)):
        raise HTTPException(409, "This sensor has recorded history and cannot be deleted.")
    db.delete(sensor)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "This sensor has recorded history and cannot be deleted.") from error

    return {
        "message": "Sensor deleted successfully"
    }
