import json
import os
import re
from datetime import datetime
from pathlib import Path

import fitz
import pytesseract
from PIL import Image
from docx import Document as DocxDocument
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pptx import Presentation
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth import create_access_token, get_current_user, hash_password, verify_password
from .database import Base, engine, get_db
from .models import (
    ChatMessage,
    Conversation,
    Document,
    DocumentChunk,
    Flashcard,
    LearningSpace,
    Quiz,
    Roadmap,
    StudyPlan,
    StudySession,
    User,
)
from .schemas import (
    ChatRequest,
    GenerateRequest,
    LoginRequest,
    RegisterRequest,
    SpaceRequest,
    StudyPlanRequest,
    TokenResponse,
)


Base.metadata.create_all(bind=engine)
app = FastAPI(title="LearnSphere AI API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", Path(__file__).resolve().parent.parent / "uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_FILE_SIZE = 25 * 1024 * 1024


def _space(db: Session, space_id: int, user: User) -> LearningSpace:
    space = db.get(LearningSpace, space_id)
    if not space or space.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Learning space not found")
    return space


def _extract_text(file_path: Path, mime_type: str) -> str:
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        with fitz.open(file_path) as pdf:
            return "\n\n".join(
                f"[Page {index}] {page.get_text('text')}"
                for index, page in enumerate(pdf, start=1)
            )
    if suffix == ".docx":
        return "\n".join(paragraph.text for paragraph in DocxDocument(file_path).paragraphs)
    if suffix == ".pptx":
        slides = []
        for index, slide in enumerate(Presentation(file_path).slides, start=1):
            text = "\n".join(
                shape.text for shape in slide.shapes if hasattr(shape, "text")
            )
            slides.append(f"[Slide {index}] {text}")
        return "\n\n".join(slides)
    if suffix in {".txt", ".md"}:
        return file_path.read_text(encoding="utf-8", errors="replace")
    if suffix in {".png", ".jpg", ".jpeg", ".bmp", ".tiff"}:
        try:
            return pytesseract.image_to_string(Image.open(file_path))
        except pytesseract.TesseractNotFoundError as exc:
            raise HTTPException(
                status_code=422,
                detail="OCR engine is not installed. Install Tesseract OCR to process images.",
            ) from exc
    raise HTTPException(status_code=400, detail="Unsupported file type")


def _chunks(text: str, size: int = 900) -> list[str]:
    paragraphs = re.split(r"\n\s*\n", text)
    chunks, current = [], ""
    for paragraph in paragraphs:
        if len(current) + len(paragraph) > size and current:
            chunks.append(current.strip())
            current = paragraph
        else:
            current = f"{current}\n{paragraph}".strip()
    if current:
        chunks.append(current.strip())
    return chunks or ["No extractable text was found."]


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "LearnSphere AI"}


@app.post("/api/auth/register", response_model=TokenResponse)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.email == str(payload.email).lower())):
        raise HTTPException(status_code=409, detail="Email is already registered")
    user = User(
        name=payload.name,
        email=str(payload.email).lower(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": {"id": user.id, "name": user.name, "email": user.email},
    }


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == str(payload.email).lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": {"id": user.id, "name": user.name, "email": user.email},
    }


@app.get("/api/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "name": user.name, "email": user.email}


@app.get("/api/spaces")
def list_spaces(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    spaces = db.scalars(select(LearningSpace).where(LearningSpace.owner_id == user.id).order_by(LearningSpace.created_at.desc())).all()
    return [
        {"id": s.id, "name": s.name, "description": s.description, "goal": s.goal}
        for s in spaces
    ]


@app.post("/api/spaces")
def create_space(
    payload: SpaceRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    space = LearningSpace(owner_id=user.id, name=payload.name, description=payload.description, goal=payload.goal)
    db.add(space)
    db.commit()
    db.refresh(space)
    return {"id": space.id, "name": space.name, "description": space.description, "goal": space.goal}


@app.get("/api/spaces/{space_id}/documents")
def list_documents(space_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _space(db, space_id, user)
    docs = db.scalars(select(Document).where(Document.space_id == space_id).order_by(Document.created_at.desc())).all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "mime_type": d.mime_type,
            "size_bytes": d.size_bytes,
            "summary": d.summary,
            "created_at": d.created_at.isoformat(),
        }
        for d in docs
    ]


@app.post("/api/spaces/{space_id}/documents")
async def upload_document(
    space_id: int,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _space(db, space_id, user)
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds the 25 MB limit")
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".pdf", ".docx", ".txt", ".md", ".pptx", ".png", ".jpg", ".jpeg", ".bmp", ".tiff"}:
        raise HTTPException(status_code=400, detail="Unsupported file type")

    safe_name = f"{datetime.utcnow().timestamp()}_{re.sub(r'[^A-Za-z0-9_.-]', '_', file.filename or 'upload')}"
    file_path = UPLOAD_DIR / safe_name
    file_path.write_bytes(content)
    try:
        text = _extract_text(file_path, file.content_type or "")
    except Exception as exc:
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail=f"Could not extract document text: {exc}") from exc

    document = Document(
        owner_id=user.id,
        space_id=space_id,
        filename=file.filename or "upload",
        mime_type=file.content_type or "application/octet-stream",
        size_bytes=len(content),
        extracted_text=text,
        summary=_summarize(text),
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    for position, chunk in enumerate(_chunks(text)):
        page_match = re.search(r"\[Page (\d+)\]", chunk)
        page_number = int(page_match.group(1)) if page_match else 1
        db.add(DocumentChunk(document_id=document.id, content=chunk, page_number=page_number, position=position))
    db.commit()
    return {"id": document.id, "filename": document.filename, "summary": document.summary}


def _summarize(text: str) -> str:
    sentences = re.split(r"(?<=[.!?])\s+", re.sub(r"\[Page \d+\]", "", text))
    useful = [sentence.strip() for sentence in sentences if len(sentence.strip()) > 30]
    return " ".join(useful[:5])[:1200] or "No meaningful text was extracted."


@app.post("/api/spaces/{space_id}/chat")
def chat(
    space_id: int,
    payload: ChatRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _space(db, space_id, user)
    conversation = db.get(Conversation, payload.conversation_id) if payload.conversation_id else None
    if not conversation or conversation.space_id != space_id:
        conversation = Conversation(space_id=space_id, title=payload.message[:60])
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    db.add(ChatMessage(conversation_id=conversation.id, role="user", content=payload.message))

    keywords = set(re.findall(r"[A-Za-z0-9]{4,}", payload.message.lower()))
    chunks = db.scalars(
        select(DocumentChunk)
        .join(Document)
        .where(Document.space_id == space_id)
        .order_by(DocumentChunk.position)
    ).all()
    ranked = sorted(
        chunks,
        key=lambda chunk: sum(word in chunk.content.lower() for word in keywords),
        reverse=True,
    )
    matches = [chunk for chunk in ranked[:4] if chunk.content.strip()]

    if matches:
        cited = "\n\n".join(
            f"**Source: {_document_name(db, chunk.document_id)}, page {chunk.page_number}**\n{chunk.content[:700]}"
            for chunk in matches
        )
        answer = (
            f"Here is the explanation for a **{payload.learning_level}** level learner:\n\n"
            f"Based on your uploaded material, {payload.message.rstrip('?').lower()} is addressed below.\n\n"
            f"{cited}\n\n"
            "In simple terms, start with the key definitions above, then apply them to the worked example or question."
        )
        citations = json.dumps([{"document_id": c.document_id, "page": c.page_number} for c in matches])
    else:
        answer = (
            "I do not have enough information in the uploaded documents for this workspace to answer confidently. "
            "Upload a relevant PDF, DOCX, PPTX, Markdown, or text file, or add a source for external verification."
        )
        citations = "[]"

    db.add(ChatMessage(conversation_id=conversation.id, role="assistant", content=answer, citations=citations))
    db.commit()
    return {"conversation_id": conversation.id, "answer": answer, "citations": json.loads(citations)}


def _document_name(db: Session, document_id: int) -> str:
    document = db.get(Document, document_id)
    return document.filename if document else "Uploaded document"


@app.post("/api/spaces/{space_id}/quiz")
def generate_quiz(
    space_id: int,
    payload: GenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _space(db, space_id, user)
    topic = payload.topic or "the uploaded material"
    questions = [
        {
            "id": index + 1,
            "question": f"Which statement best describes a key concept in {topic}?",
            "options": [
                "It must be identified from the source material",
                "It is unrelated to the topic",
                "It always has a single universal implementation",
                "It cannot be evaluated",
            ],
            "answer": 0,
            "explanation": "Review the uploaded source and derive the core definition.",
        }
        for index in range(payload.count)
    ]
    quiz = Quiz(space_id=space_id, title=f"{topic} - {payload.difficulty.title()} Quiz", difficulty=payload.difficulty, questions=json.dumps(questions))
    db.add(quiz)
    db.commit()
    db.refresh(quiz)
    return {"id": quiz.id, "title": quiz.title, "difficulty": quiz.difficulty, "questions": questions}


@app.get("/api/spaces/{space_id}/quizzes")
def list_quizzes(space_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _space(db, space_id, user)
    quizzes = db.scalars(select(Quiz).where(Quiz.space_id == space_id).order_by(Quiz.created_at.desc())).all()
    return [{"id": q.id, "title": q.title, "difficulty": q.difficulty, "questions": json.loads(q.questions), "score": q.score} for q in quizzes]


@app.post("/api/spaces/{space_id}/flashcards")
def generate_flashcards(
    space_id: int,
    payload: GenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _space(db, space_id, user)
    topic = payload.topic or "the workspace topic"
    cards = []
    for index in range(payload.count):
        card = Flashcard(
            space_id=space_id,
            question=f"What is a key point #{index + 1} to remember about {topic}?",
            answer="Review the matching section in your uploaded study material.",
        )
        db.add(card)
        cards.append(card)
    db.commit()
    return [{"id": card.id, "question": card.question, "answer": card.answer} for card in cards]


@app.get("/api/spaces/{space_id}/flashcards")
def list_flashcards(space_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _space(db, space_id, user)
    cards = db.scalars(select(Flashcard).where(Flashcard.space_id == space_id)).all()
    return [{"id": c.id, "question": c.question, "answer": c.answer, "difficulty": c.difficulty} for c in cards]


@app.post("/api/spaces/{space_id}/roadmap")
def create_roadmap(
    space_id: int,
    payload: GenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _space(db, space_id, user)
    topic = payload.topic or "Personalized learning plan"
    topics = [
        {"title": "Build core fundamentals", "completed": False},
        {"title": "Study with worked examples", "completed": False},
        {"title": "Practice targeted questions", "completed": False},
        {"title": "Complete a mock assessment", "completed": False},
        {"title": "Review weak topics", "completed": False},
    ]
    roadmap = Roadmap(space_id=space_id, title=topic, topics=json.dumps(topics))
    db.add(roadmap)
    db.commit()
    db.refresh(roadmap)
    return {"id": roadmap.id, "title": roadmap.title, "topics": topics, "progress": 0}


@app.post("/api/spaces/{space_id}/study-plan")
def create_study_plan(
    space_id: int,
    payload: StudyPlanRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _space(db, space_id, user)
    subjects = payload.subjects or ["Core concepts", "Practice", "Revision"]
    plan = {
        "exam_date": payload.exam_date,
        "daily_minutes": payload.daily_minutes,
        "schedule": [
            {"day": "Monday", "tasks": [f"Study {subjects[0]}"]},
            {"day": "Tuesday", "tasks": ["Practice questions"]},
            {"day": "Wednesday", "tasks": ["Revision and flashcards"]},
            {"day": "Thursday", "tasks": [f"Study {subjects[-1]}"]},
            {"day": "Friday", "tasks": ["Timed mock test"]},
            {"day": "Saturday", "tasks": ["Review weak topics"]},
            {"day": "Sunday", "tasks": ["Rest and weekly review"]},
        ],
    }
    study_plan = StudyPlan(
        space_id=space_id,
        exam_date=payload.exam_date,
        daily_minutes=payload.daily_minutes,
        plan=json.dumps(plan),
    )
    db.add(study_plan)
    db.commit()
    db.refresh(study_plan)
    return plan


@app.get("/api/spaces/{space_id}/analytics")
def analytics(space_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _space(db, space_id, user)
    documents = db.scalar(select(__import__("sqlalchemy").func.count(Document.id)).where(Document.space_id == space_id)) or 0
    quizzes = db.scalar(select(__import__("sqlalchemy").func.count(Quiz.id)).where(Quiz.space_id == space_id)) or 0
    flashcards = db.scalar(select(__import__("sqlalchemy").func.count(Flashcard.id)).where(Flashcard.space_id == space_id)) or 0
    return {
        "study_hours": 0,
        "documents": documents,
        "topics_completed": 0,
        "quiz_count": quizzes,
        "flashcards": flashcards,
        "average_score": 0,
        "readiness": 35,
    }
