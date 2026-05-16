**Project Setup**
- **Repository:** concise instructions for running backend and frontend locally.

**Backend Setup**
- **Folder:** `backend`
- **Create venv:** `python -m venv venv`
- **Activate venv (Windows):** `venv\\Scripts\\activate`
- **Install dependencies:** `pip install -r requirements.txt`
- **Seed database:** `python seed_db.py`
- **Run server:** `uvicorn main:app --reload`

**Frontend Setup**
- **Folder:** `frontend`
- **Install deps:** `npm i`
- **Run dev server:** `npm run dev`

**Accessing the App**
- After the frontend starts, open: `http://localhost:5173/`

**Notes**
- Run the backend commands in one terminal and the frontend commands in another.
- The backend uses the virtual environment in `backend/venv` on Windows.
