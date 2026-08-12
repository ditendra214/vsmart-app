from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.ai.recommendation import recommend_parking
from app.parking import get_parking_zones

app = FastAPI(
    title="vSmart API",
    description="AI-powered smart street parking management platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {
        "message": "vSmart API is running",
        "status": "online"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


@app.get("/parking/zones")
def parking_zones():
    return get_parking_zones()


@app.get("/parking/recommend")
def parking_recommendation():

    zones = get_parking_zones()

    recommendations = recommend_parking(zones)

    return {
        "recommended": recommendations[0],
        "alternatives": recommendations[1:]
    }