import re
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field


def _new_password(value: str) -> str:
    # bcrypt only reads the first 72 *bytes*; multi-byte characters can overflow a 72-char limit.
    if len(value.encode()) > 72:
        raise ValueError("is too long, use at most 72 bytes")
    if not (re.search(r"[A-Za-z]", value) and re.search(r"\d", value)):
        raise ValueError("must include at least one letter and one number")
    return value


def _person_name(value: str) -> str:
    if not re.search(r"[^\W\d_]", value):
        raise ValueError("must contain letters")
    return " ".join(value.split())


NewPassword = Annotated[str, Field(min_length=8, max_length=72), AfterValidator(_new_password)]
Name = Annotated[str, Field(min_length=2, max_length=60), AfterValidator(_person_name)]
Rupees = Annotated[int, Field(ge=1, le=10_000_000)]


class RegisterIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: Name
    email: EmailStr
    password: NewPassword


class ProfileIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: Name
    phone: str = Field(default="", max_length=20, pattern=r"^[0-9+\-\s()]*$")
    location: str = Field(default="", max_length=60)
    bio: str = Field(default="", max_length=200)
    interests: list[Annotated[str, Field(max_length=30)]] = Field(default_factory=list, max_length=8)


class PasswordIn(BaseModel):
    current_password: str | None = Field(default=None, max_length=72)
    new_password: NewPassword


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str = Field(max_length=1000)
    new_password: NewPassword


class VerifyPasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)


class DeleteAccountIn(BaseModel):
    password: str | None = Field(default=None, max_length=72)
    confirm: Literal["DELETE"]


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class GoogleIn(BaseModel):
    id_token: str


class AlertIn(BaseModel):
    product_id: str
    target_price: Rupees


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    # Assistant replies are long Markdown answers; user input is capped at 1500 by the client.
    content: str = Field(min_length=1, max_length=6000)


class ChatIn(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)


class RecommendIn(BaseModel):
    category: str = Field(max_length=40)
    budget: Rupees
    priorities: list[Annotated[str, Field(max_length=40)]] = Field(default_factory=list, max_length=6)
    needs: str = Field(default="", max_length=400)


class CompareIn(BaseModel):
    ids: list[str] = Field(min_length=2, max_length=3)
    priority: str = Field(default="", max_length=200)


# ── Answers the AI must give (anything else counts as a failed answer) ──
class Pick(BaseModel):
    id: str
    match: float = Field(ge=0, le=100)
    reason: str


class Recommendation(BaseModel):
    summary: str
    picks: list[Pick]


class Insights(BaseModel):
    pros: list[str] = Field(min_length=1)
    cons: list[str] = Field(min_length=1)
    best_for: str
    verdict: str


class PriceInsight(BaseModel):
    summary: str
    advice: Literal["Buy now", "Fair price", "Wait for a drop"]
    tip: str


class BestFor(BaseModel):
    id: str
    label: str


class Verdict(BaseModel):
    winner_id: str | None
    headline: str
    reason: str
    best_for: list[BestFor]
