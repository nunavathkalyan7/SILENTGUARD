from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, Field, StringConstraints, field_validator


class SensorDetails(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    location: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class SensorCreate(SensorDetails):
    noise_threshold: float = Field(85, ge=0, le=200)


class SensorUpdate(SensorDetails):
    noise_threshold: float | None = Field(None, ge=0, le=200)
    status: Literal["Online", "Offline", "Warning"] | None = None
    current_noise: float | None = Field(None, ge=0, le=200)


class SensorResponse(SensorDetails):
    id: int
    status: str
    current_noise: float
    noise_threshold: float
    created_at: AwareDatetime

    model_config = {"from_attributes": True}

    @field_validator("created_at", mode="before")
    @classmethod
    def assume_utc_for_sqlite(cls, value):
        if isinstance(value, datetime) and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value
