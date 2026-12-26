# LearnSphere AI

A full-stack personal AI learning platform with JWT authentication, private learning spaces, document extraction, source-grounded tutoring, quizzes, flashcards, roadmaps, and analytics.

## Technology

- React 19 + TypeScript + Vite
- FastAPI + SQLAlchemy
- PostgreSQL, with SQLite available as a fallback for local development
- PyMuPDF, python-docx, python-pptx, Pillow, and pytesseract

## Local setup

### Backend

```powershell
cd "C:\Users\dines\OneDrive\Documents\Github_Projects\LearnSphere AI\backend"
python -m pip install -r requirements.txt
python setup_db.py
uvicorn main:app --reload
```

`setup_db.py` creates the PostgreSQL database named in `DATABASE_URL` if needed, then creates the application tables. The backend reads PostgreSQL credentials and the JWT secret from `backend/.env`.

For image OCR, install Tesseract OCR separately and ensure `tesseract.exe` is available on `PATH`.

### Frontend

From the project root, start (or restart) the frontend with:

```cmd
start-frontend.cmd
```

This adds the installed Node.js directory to PATH, stops only a Node process listening on port 5173, and starts Vite.

Alternatively, run the frontend directly:

```powershell
cd "C:\Users\dines\OneDrive\Documents\Github_Projects\LearnSphere AI\frontend"
npm install
npm run dev
```

Open `http://localhost:5173`. The API is available at `http://localhost:8000`, with interactive documentation at `/docs`.

## Security

- Passwords are hashed with PBKDF2-SHA256.
- API endpoints use JWT bearer authentication.
- Learning spaces and documents are isolated by the authenticated owner.
- Uploaded files are size-limited and type-validated.
- Set a strong `JWT_SECRET` and restrict `CORS_ORIGINS` for deployment.

## Supported documents

PDF, DOCX, PPTX, TXT, Markdown, PNG, JPG, JPEG, BMP, and TIFF. Image OCR requires Tesseract OCR to be installed separately.
