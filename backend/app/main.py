from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.database import get_db
from app.models import BlockedSite
from app.schemas import SiteRequest
from sqlalchemy.orm import Session
from sqlalchemy import func

from .database import engine, Base, get_db
from .models import (
    BlockedSite,
    UserSettings,
    FocusSession,
    BlockEvent
)

from .schemas import (
    SiteRequest,
    SettingsRequest,
    SessionRequest,
    BlockEventRequest
)


# ---------------------------------------------------------
# DATABASE
# ---------------------------------------------------------

Base.metadata.create_all(bind=engine)


# ---------------------------------------------------------
# APP
# ---------------------------------------------------------

app = FastAPI(
    title="Deep Work API",
    version="1.0.0"
)


# ---------------------------------------------------------
# CORS
# ---------------------------------------------------------

app.add_middleware(
    CORSMiddleware,

    allow_origins=["*"],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"],
)


# ---------------------------------------------------------
# HEALTH CHECK
# ---------------------------------------------------------

@app.get("/api/health")
def health():

    return {
        "status": "ok",
        "message": "Deep Work backend is running"
    }


# ---------------------------------------------------------
# GET BLOCKED WEBSITES
# ---------------------------------------------------------


@app.get("/api/sites")
def get_sites(device_id: str, db: Session = Depends(get_db)):
    sites = db.query(BlockedSite).filter(
        BlockedSite.device_id == device_id
    ).all()

    return {
        "sites": [
            {
                "domain": site.domain,
                "block_type": site.block_type
            }
            for site in sites
        ]
    }



# ---------------------------------------------------------
# ADD WEBSITE
# ---------------------------------------------------------


@app.post("/api/sites")
def add_site(request: SiteRequest, db: Session = Depends(get_db)):
    block_type = request.block_type.lower()

    if block_type not in ("hard", "soft"):
        raise HTTPException(
            status_code=400,
            detail="block_type must be 'hard' or 'soft'"
        )

    existing_site = db.query(BlockedSite).filter(
        BlockedSite.device_id == request.device_id,
        BlockedSite.domain == request.domain
    ).first()

    if existing_site:
        existing_site.block_type = block_type
        db.commit()
        return {
            "message": "Website rule updated",
            "domain": existing_site.domain,
            "block_type": existing_site.block_type
        }

    new_site = BlockedSite(
        device_id=request.device_id,
        domain=request.domain,
        block_type=block_type
    )

    db.add(new_site)
    db.commit()
    db.refresh(new_site)

    return {
        "message": "Website added",
        "domain": new_site.domain,
        "block_type": new_site.block_type
    }



# ---------------------------------------------------------
# DELETE WEBSITE
# ---------------------------------------------------------

@app.delete("/api/sites/{domain}")
def delete_site(
    domain: str,
    device_id: str,
    db: Session = Depends(get_db)
):

    site = (
        db.query(BlockedSite)
        .filter(
            BlockedSite.device_id == device_id,
            BlockedSite.domain == domain
        )
        .first()
    )

    if not site:
        raise HTTPException(
            status_code=404,
            detail="Site not found"
        )

    db.delete(site)
    db.commit()

    return {
        "message": "Site removed"
    }


# ---------------------------------------------------------
# CLEAR ALL WEBSITES
# ---------------------------------------------------------

@app.delete("/api/sites")
def clear_sites(
    device_id: str,
    db: Session = Depends(get_db)
):

    (
        db.query(BlockedSite)
        .filter(
            BlockedSite.device_id == device_id
        )
        .delete()
    )

    db.commit()

    return {
        "message": "All sites removed"
    }


# ---------------------------------------------------------
# SETTINGS
# ---------------------------------------------------------

@app.get("/api/settings")
def get_settings(
    device_id: str,
    db: Session = Depends(get_db)
):

    settings = (
        db.query(UserSettings)
        .filter(
            UserSettings.device_id == device_id
        )
        .first()
    )

    if not settings:

        settings = UserSettings(
            device_id=device_id
        )

        db.add(settings)
        db.commit()
        db.refresh(settings)

    return {
        "focus_minutes": settings.focus_minutes,
        "short_break_minutes": settings.short_break_minutes,
        "long_break_minutes": settings.long_break_minutes,
        "cycles_before_long": settings.cycles_before_long
    }


@app.put("/api/settings")
def update_settings(
    request: SettingsRequest,
    db: Session = Depends(get_db)
):

    settings = (
        db.query(UserSettings)
        .filter(
            UserSettings.device_id ==
            request.device_id
        )
        .first()
    )

    if not settings:

        settings = UserSettings(
            device_id=request.device_id
        )

        db.add(settings)

    settings.focus_minutes = request.focus_minutes
    settings.short_break_minutes = request.short_break_minutes
    settings.long_break_minutes = request.long_break_minutes
    settings.cycles_before_long = request.cycles_before_long

    db.commit()

    return {
        "message": "Settings saved"
    }


# ---------------------------------------------------------
# FOCUS SESSION
# ---------------------------------------------------------

@app.post("/api/sessions")
def create_session(
    request: SessionRequest,
    db: Session = Depends(get_db)
):

    session = FocusSession(
        device_id=request.device_id,
        phase=request.phase,
        duration_seconds=request.duration_seconds,
        completed=request.completed
    )

    db.add(session)
    db.commit()

    return {
        "message": "Session recorded"
    }


# ---------------------------------------------------------
# BLOCK EVENT
# ---------------------------------------------------------

@app.post("/api/block-events")
def create_block_event(
    request: BlockEventRequest,
    db: Session = Depends(get_db)
):

    event = BlockEvent(
        device_id=request.device_id,
        domain=request.domain
    )

    db.add(event)
    db.commit()

    return {
        "message": "Block event recorded"
    }


# ---------------------------------------------------------
# ANALYTICS
# ---------------------------------------------------------

@app.get("/api/analytics")
def analytics(
    device_id: str,
    db: Session = Depends(get_db)
):

    focus_seconds = (
        db.query(
            func.sum(
                FocusSession.duration_seconds
            )
        )
        .filter(
            FocusSession.device_id == device_id,
            FocusSession.phase == "focus",
            FocusSession.completed == True
        )
        .scalar()
    )

    completed_sessions = (
        db.query(FocusSession)
        .filter(
            FocusSession.device_id == device_id,
            FocusSession.phase == "focus",
            FocusSession.completed == True
        )
        .count()
    )

    blocked_attempts = (
        db.query(BlockEvent)
        .filter(
            BlockEvent.device_id == device_id
        )
        .count()
    )

    return {
        "focus_seconds": focus_seconds or 0,
        "focus_minutes": (focus_seconds or 0) // 60,
        "completed_focus_sessions": completed_sessions,
        "blocked_attempts": blocked_attempts
    }