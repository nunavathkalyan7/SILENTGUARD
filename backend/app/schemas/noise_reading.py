from datetime import datetime, timezone

from pydantic import AwareDatetime, field_validator, BaseModel, Field


class NoiseReadingCreate(BaseModel):
    sensor_id: int = Field(gt=0)
    noise_level: float = Field(ge=0, le=200)


class NoiseReadingResponse(BaseModel):
    id: int
    sensor_id: int
    noise_level: float
    recorded_at: AwareDatetime

    @field_validator("recorded_at", mode="before")
    @classmethod
    def assume_utc_for_sqlite(cls, value):
        if isinstance(value, datetime) and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value

    model_config = {
        "from_attributes": True
    }
