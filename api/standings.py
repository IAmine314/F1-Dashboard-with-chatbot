from fastapi import APIRouter, HTTPException, Query
from fastf1.ergast import Ergast
import pandas as pd
import logging

router = APIRouter(prefix="/api", tags=["standings"])

# Constructor mapping for team codes (used for UI styling/colors)
TEAM_CODE_MAP = {
    "mercedes": "MERC",
    "ferrari": "FERR",
    "mclaren": "MCL",
    "red bull": "RBR",
    "red_bull": "RBR",
    "rb": "RB",
    "racing bulls": "RB",
    "racing_bulls": "RB",
    "alpine": "ALP",
    "haas": "HAAS",
    "haas f1 team": "HAAS",
    "audi": "AUDI",
    "sauber": "AUDI",
    "williams": "WIL",
    "aston martin": "AMR",
    "aston_martin": "AMR",
    "cadillac": "CAD"
}

def fetch_live_driver_standings(season: str | int = "current"):
    """
    Queries Ergast via FastF1 to pull real-time season driver standings.
    """
    ergast = Ergast()
    response = ergast.get_driver_standings(season=season)
    
    if not response or not response.content or len(response.content) == 0:
        raise HTTPException(
            status_code=503, 
            detail=f"Unable to fetch driver standings for season '{season}' from Ergast API."
        )

    df: pd.DataFrame = response.content[0]
    standings_list = []
    
    for idx, row in df.iterrows():
        raw_constructors = row.get("constructorNames", ["Unknown"])
        if isinstance(raw_constructors, list) and len(raw_constructors) > 0:
            team_name = str(raw_constructors[0])
        else:
            team_name = str(raw_constructors)

        team_key = team_name.lower().strip()
        team_code = TEAM_CODE_MAP.get(team_key, "MERC")

        driver_given = row.get("givenName", "")
        driver_family = row.get("familyName", "")
        full_name = f"{driver_given} {driver_family}".strip() or str(row.get("driverId", "Driver"))

        standings_list.append({
            "pos": int(row.get("position", idx + 1)),
            "driver": full_name,
            "code": str(row.get("driverCode", "")),
            "team": team_name,
            "team_code": team_code,
            "points": float(row.get("points", 0.0))
        })

    return standings_list


def fetch_live_constructor_standings(season: str | int = "current"):
    """
    Queries Ergast via FastF1 to pull real-time season constructor (team) standings.
    """
    ergast = Ergast()
    response = ergast.get_constructor_standings(season=season)
    
    if not response or not response.content or len(response.content) == 0:
        raise HTTPException(
            status_code=503, 
            detail=f"Unable to fetch constructor standings for season '{season}' from Ergast API."
        )

    df: pd.DataFrame = response.content[0]
    standings_list = []
    
    for idx, row in df.iterrows():
        team_name = str(row.get("constructorName", row.get("constructorId", "Unknown")))
        team_key = team_name.lower().strip()
        team_code = TEAM_CODE_MAP.get(team_key, "MERC")

        standings_list.append({
            "pos": int(row.get("position", idx + 1)),
            "team": team_name,
            "team_code": team_code,
            "points": float(row.get("points", 0.0))
        })

    return standings_list


@router.get("/standings")
def get_standings(
    season: str = "current", 
    type: str = Query("drivers", regex="^(drivers|constructors)$")
):
    """
    Endpoint: GET /api/standings?season=current&type=drivers|constructors
    Dynamically fetches driver or constructor standings from FastF1 via Ergast.
    """
    try:
        parsed_season = int(season) if season.isdigit() else season
        
        if type == "constructors":
            data = fetch_live_constructor_standings(season=parsed_season)
        else:
            data = fetch_live_driver_standings(season=parsed_season)
        
        return {
            "status": "success",
            "season": season,
            "type": type,
            "count": len(data),
            "standings": data
        }
    except Exception as e:
        logging.error(f"Error retrieving {type} standings: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch live {type} standings: {str(e)}")