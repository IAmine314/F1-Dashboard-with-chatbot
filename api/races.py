# f1_app/api/races.py
from fastapi import APIRouter, HTTPException
import fastf1
import pandas as pd
import logging

router = APIRouter(prefix="/api", tags=["races"])

@router.get("/races")
def get_season_calendar(year: int = 2026):
    """
    Fetches the full 2026 Formula 1 race calendar using FastF1.
    """
    try:
        schedule: pd.DataFrame = fastf1.get_event_schedule(year, include_testing=False)
        races = []

        for index, row in schedule.iterrows():
            event_name = str(row.get("EventName", ""))
            event_date = str(row.get("EventDate", "")).split("T")[0]
            country = str(row.get("Country", ""))
            location = str(row.get("Location", ""))
            round_num = int(row.get("RoundNumber", index + 1))

            races.append({
                "round": round_num,
                "event_name": event_name,
                "country": country,
                "location": location,
                "date": event_date,
                "search_name": event_name.replace("Grand Prix", "").strip()
            })

        return {"year": year, "count": len(races), "races": races}

    except Exception as e:
        logging.error(f"Failed to fetch event schedule: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to load calendar: {str(e)}")