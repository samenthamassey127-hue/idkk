"""
Authentication & User Progress Router.
"""
from __future__ import annotations
from typing import Optional
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from services import db_service

router = APIRouter(prefix="/api", tags=["auth"])


class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    role: str = "student"


class LoginRequest(BaseModel):
    identifier: str
    password: str


class TrackProgressRequest(BaseModel):
    event_type: str
    item_id: Optional[str] = None
    correct: bool = False


def _extract_token(authorization: Optional[str]) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="Not authenticated")
    parts = authorization.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return authorization.strip()


@router.post("/auth/register")
async def register(req: RegisterRequest):
    try:
        return db_service.register_user(req.username, req.email, req.password, req.role)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/auth/login")
async def login(req: LoginRequest):
    try:
        return db_service.login_user(req.identifier, req.password)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.get("/auth/me")
async def get_me(authorization: Optional[str] = Header(None)):
    token = _extract_token(authorization)
    session = db_service.get_session_user(token)
    if not session:
        raise HTTPException(status_code=401, detail="Session expired or invalid")
    return session


@router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization:
        token = _extract_token(authorization)
        db_service.logout_session(token)
    return {"ok": True}


@router.post("/progress/track")
async def track_progress(req: TrackProgressRequest, authorization: Optional[str] = Header(None)):
    token = _extract_token(authorization)
    session = db_service.get_session_user(token)
    if not session:
        raise HTTPException(status_code=401, detail="Session expired or invalid")
    progress = db_service.record_progress(
        user_id=session["user"]["id"],
        event_type=req.event_type,
        item_id=req.item_id,
        correct=req.correct,
    )
    return {"progress": progress}
