from pydantic import BaseModel, EmailStr, Field, StringConstraints, field_validator
from typing import Annotated

class Token(BaseModel):
    access_token: str
    token_type: str
class UserCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    email: EmailStr
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def validate_password_bytes(cls, password: str) -> str:
        if len(password.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes")
        return password


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    is_active: bool
    role: str

    model_config = {
        "from_attributes": True
    }

class ProfileUpdate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class PasswordChange(BaseModel):
    current_password: str
    password: str = Field(min_length=8)

    validate_password_bytes = field_validator("password")(UserCreate.validate_password_bytes)
