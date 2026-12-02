from pydantic import BaseModel

class SiteRequest(BaseModel):
    device_id: str
    domain: str
    block_type: str = "hard"


class SettingsRequest(BaseModel):
    device_id: str
    focus_minutes: int
    short_break_minutes: int
    long_break_minutes: int
    cycles_before_long: int


class SessionRequest(BaseModel):
    device_id: str
    phase: str
    duration_seconds: int
    completed: bool


class BlockEventRequest(BaseModel):
    device_id: str
    domain: str