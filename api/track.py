import os
import fastf1
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

router = APIRouter(prefix="/api", tags=["track"])

TRACKS_DIR = os.path.join("api", "static", "tracks_clean")

@router.get("/track_map")
def get_track_map(year: int, event_name: str):
    """
    Returns the pre-generated clean track map image. 
    Falls back to using 2025 track layouts for the 2026 season.
    """
    try:
        # MAP 2026 REQUESTS TO 2025 ASSETS
        target_year = 2025 if year == 2026 else year
        
        # Get the event schedule for the target year
        schedule = fastf1.get_event_schedule(target_year, include_testing=False)
        match = schedule[schedule['EventName'].str.lower() == event_name.lower()]
        
        if match.empty:
            # Fallback check: try matching partial names if official naming changed slightly
            match = schedule[schedule['EventName'].str.contains(event_name.split()[0], case=False, na=False)]
            if match.empty:
                raise HTTPException(status_code=404, detail=f"Event '{event_name}' not found for year {target_year}.")
            
        round_num = int(match.iloc[0]['RoundNumber'])
        actual_event_name = match.iloc[0]['EventName']
        
        # Format filename to match your bulk generation script style (e.g., "1_Australian_Grand_Prix.png")
        safe_name = "".join(c for c in actual_event_name if c.isalnum() or c in (' ', '_')).strip().replace(' ', '_')
        filename = f"{round_num}_{safe_name}.png"
        file_path = os.path.join(TRACKS_DIR, filename)
        
        # If the 2025 file exists on disk, return it directly
        if os.path.exists(file_path):
            return FileResponse(file_path, media_type="image/png")
            
        raise HTTPException(
            status_code=404, 
            detail=f"Track map asset '{filename}' not found in {TRACKS_DIR}."
        )

    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))