from datetime import datetime

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, Boolean
from sqlalchemy.orm import relationship

from .database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    spaces = relationship("LearningSpace", back_populates="owner", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="owner", cascade="all, delete-orphan")


class LearningSpace(Base):
    __tablename__ = "learning_spaces"
    id = Column(Integer, primary_key=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    goal = Column(String(160), default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="spaces")
    documents = relationship("Document", back_populates="space", cascade="all, delete-orphan")
    conversations = relationship("Conversation", back_populates="space", cascade="all, delete-orphan")
    quizzes = relationship("Quiz", back_populates="space", cascade="all, delete-orphan")
    flashcards = relationship("Flashcard", back_populates="space", cascade="all, delete-orphan")
    roadmaps = relationship("Roadmap", back_populates="space", cascade="all, delete-orphan")
    study_plans = relationship("StudyPlan", back_populates="space", cascade="all, delete-orphan")


class Document(Base):
    __tablename__ = "documents"
    id = Column(Integer, primary_key=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    space_id = Column(Integer, ForeignKey("learning_spaces.id"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    mime_type = Column(String(120), nullable=False)
    size_bytes = Column(Integer, nullable=False)
    extracted_text = Column(Text, default="")
    summary = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="documents")
    space = relationship("LearningSpace", back_populates="documents")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")


class DocumentChunk(Base):
    __tablename__ = "document_chunks"
    id = Column(Integer, primary_key=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    page_number = Column(Integer, default=1)
    position = Column(Integer, default=0)
    document = relationship("Document", back_populates="chunks")


class Conversation(Base):
    __tablename__ = "conversations"
    id = Column(Integer, primary_key=True)
    space_id = Column(Integer, ForeignKey("learning_spaces.id"), nullable=False, index=True)
    title = Column(String(255), default="New conversation")
    created_at = Column(DateTime, default=datetime.utcnow)
    space = relationship("LearningSpace", back_populates="conversations")
    messages = relationship("ChatMessage", back_populates="conversation", cascade="all, delete-orphan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    id = Column(Integer, primary_key=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False, index=True)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    citations = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    conversation = relationship("Conversation", back_populates="messages")


class Quiz(Base):
    __tablename__ = "quizzes"
    id = Column(Integer, primary_key=True)
    space_id = Column(Integer, ForeignKey("learning_spaces.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    difficulty = Column(String(20), default="beginner")
    questions = Column(Text, nullable=False)
    score = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    space = relationship("LearningSpace", back_populates="quizzes")


class Flashcard(Base):
    __tablename__ = "flashcards"
    id = Column(Integer, primary_key=True)
    space_id = Column(Integer, ForeignKey("learning_spaces.id"), nullable=False, index=True)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    difficulty = Column(String(20), default="medium")
    due_at = Column(DateTime, default=datetime.utcnow)
    space = relationship("LearningSpace", back_populates="flashcards")


class Roadmap(Base):
    __tablename__ = "roadmaps"
    id = Column(Integer, primary_key=True)
    space_id = Column(Integer, ForeignKey("learning_spaces.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    topics = Column(Text, nullable=False)
    progress = Column(Float, default=0)
    space = relationship("LearningSpace", back_populates="roadmaps")


class StudyPlan(Base):
    __tablename__ = "study_plans"
    id = Column(Integer, primary_key=True)
    space_id = Column(Integer, ForeignKey("learning_spaces.id"), nullable=False, index=True)
    exam_date = Column(String(20), nullable=True)
    daily_minutes = Column(Integer, default=60)
    plan = Column(Text, nullable=False)
    space = relationship("LearningSpace", back_populates="study_plans")


class StudySession(Base):
    __tablename__ = "study_sessions"
    id = Column(Integer, primary_key=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    space_id = Column(Integer, ForeignKey("learning_spaces.id"), nullable=False, index=True)
    minutes = Column(Integer, nullable=False)
    topic = Column(String(255), default="")
    completed = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
