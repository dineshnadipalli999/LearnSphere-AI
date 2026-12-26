from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class SpaceRequest(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = ""
    goal: str = ""


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=5000)
    learning_level: str = "beginner"
    conversation_id: int | None = None


class GenerateRequest(BaseModel):
    topic: str = ""
    difficulty: str = "beginner"
    count: int = Field(default=5, ge=1, le=20)


class StudyPlanRequest(BaseModel):
    exam_date: str | None = None
    daily_minutes: int = Field(default=60, ge=15, le=720)
    subjects: list[str] = []
