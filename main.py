import os
import json
import fastf1
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from google import genai
from google.genai import types
from dotenv import load_dotenv

# Load environment variables from .env file for local development
load_dotenv()

# Import routers
from api.standings import router as standings_router
from api.races import router as races_router
from api.track import router as track_router

fastf1.Cache.enable_cache('f1_cache')

app = FastAPI()
STATIC_DIR = os.path.join("api", "static")

# Mount static files (CSS, JS, images)
app.mount("/api/static", StaticFiles(directory=STATIC_DIR), name="static")

# Include Routers
app.include_router(standings_router)
app.include_router(races_router)
app.include_router(track_router)

class ChatRequest(BaseModel):
    message: str


@app.get("/", response_class=HTMLResponse)
def get_index():
    with open("index.html", "r", encoding="utf-8") as f:
        return HTMLResponse(content=f.read())

@app.get("/index.html", response_class=HTMLResponse)
def get_index_file():
    with open("index.html", "r", encoding="utf-8") as f:
        return HTMLResponse(content=f.read())

@app.get("/analysis.html", response_class=HTMLResponse)
def get_analysis():
    with open("analysis.html", "r", encoding="utf-8") as f:
        return HTMLResponse(content=f.read())


def get_latest_race_results(year: int, event_name: str) -> str:
    """Fetches full grid race classification results and fastest lap using FastF1."""
    try:
        session = fastf1.get_session(year, event_name, 'R')
        session.load(telemetry=False, weather=False, messages=False)
        
        results = session.results.sort_values(by='Position')
        grid_results = []
        
        for _, row in results.iterrows():
            grid_results.append({
                "position": int(row['Position']) if not pd.isna(row['Position']) and not str(row['Position']).isalpha() else str(row['Position']),
                "grid": int(row['GridPosition']) if 'GridPosition' in row and not pd.isna(row['GridPosition']) else "-",
                "driver_number": row['DriverNumber'],
                "abbreviation": row['Abbreviation'],
                "driver_name": row['FullName'],
                "team": row['TeamName'],
                "status": row['Status'],
                "points": float(row['Points']) if 'Points' in row and not pd.isna(row['Points']) else 0.0
            })
            
        fastest_lap = session.laps.pick_fastest()
        fastest_driver = fastest_lap['Driver']
        fastest_time = str(fastest_lap['LapTime']).split()[-1]

        data = {
            "event": f"{year} {session.event['EventName']}",
            "classification": grid_results,
            "fastest_lap": f"{fastest_driver} ({fastest_time})"
        }
        return json.dumps(data)
    except Exception as e:
        return json.dumps({"error": f"Failed to fetch data for {year} {event_name}: {str(e)}"})

@app.get("/api/results")
def api_get_race_results(year: int, event_name: str):
    """API endpoint to fetch race results and classification using FastF1."""
    json_str = get_latest_race_results(year, event_name)
    data = json.loads(json_str)
    if "error" in data:
        raise HTTPException(status_code=404, detail=data["error"])
    return data


# Fetch API Key securely from environment variables
API_KEY = os.environ.get("GEMINI_API_KEY")
if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY environment variable is not set. Please check your .env file or host environment config.")

client = genai.Client(api_key=API_KEY)

config = types.GenerateContentConfig(
    tools=[get_latest_race_results],
    system_instruction=(
        "The current year is 2026 and the 2026 Formula 1 season is actively taking place. "
        "Do NOT assume 2026 races have not occurred yet. "
        "Whenever a user asks about F1 race results, finishing positions, DNFs, points, "
        "or grid standings for any driver, you MUST ALWAYS call the `get_latest_race_results` "
        "function to look up the complete classification data before answering."
    )
)

MODEL_NAME = "gemini-3.1-flash-lite"


@app.post("/chat")
def chat_endpoint(request: ChatRequest):
    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=request.message,
            config=config
        )
        return {"response": response.text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))