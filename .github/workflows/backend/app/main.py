from fastapi import FastAPI

app = FastAPI(
    title="Travelsta API",
    description="Distributed Travel Booking Platform",
    version="0.1.0",
)


@app.get("/health")
def health_check():
    return {"status": "healthy"}
