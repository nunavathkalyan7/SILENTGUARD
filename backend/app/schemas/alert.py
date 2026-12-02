from datetime import datetime, timezone

from pydantic import AwareDatetime, field_validator, BaseModel


class AlertResponse(BaseModel):
    id: int
    sensor_id: int
    noise_level: float
    threshold: float
    message: str
    status: str
    created_at: AwareDatetime

    @field_validator("created_at", mode="before")
    @classmethod
    def assume_utc_for_sqlite(cls, value):
        if isinstance(value, datetime) and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value

    model_config = {
        "from_attributes": True
    }