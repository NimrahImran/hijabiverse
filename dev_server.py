"""Run the full store locally: static frontend + API on http://localhost:8000

    pip install -r requirements.txt uvicorn
    python dev_server.py
"""
from pathlib import Path
import uvicorn
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from api.index import app

ROOT = Path(__file__).parent
app.mount("/assets", StaticFiles(directory=ROOT / "assets"), name="assets")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(ROOT / "index.html")


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
