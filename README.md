# 🏥 Hospital Management System

Production-grade HMS with EHR, Agentic AI, Voice Assistant, and Smart Notification Engine.

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI (Python) |
| Database | SQLite (SQLAlchemy ORM) |
| AI Agent | LangChain + ChatGroq (Groq API) |
| Background Jobs | Celery + Redis |
| Frontend | React Native (Expo) |
| Notifications | Firebase Cloud Messaging (FCM) |
| Voice STT | OpenAI Whisper |
| Voice TTS | gTTS (Google Text-to-Speech) |

---

## 📁 Project Structure

```
CTS-MEDICAL-PROJECT/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app
│   │   ├── config.py            # Settings
│   │   ├── database.py          # SQLite + SQLAlchemy
│   │   ├── models/              # ORM models
│   │   ├── schemas/             # Pydantic schemas
│   │   ├── routers/             # API routes
│   │   ├── services/            # Business logic
│   │   ├── ai/                  # LangChain agent + voice
│   │   ├── workers/             # Celery tasks
│   │   └── utils/               # Logger, FCM
│   ├── requirements.txt
│   ├── .env
│   └── run.py
├── frontend/
│   ├── App.js
│   ├── src/
│   │   ├── screens/             # 5 screens
│   │   ├── components/          # Reusable components
│   │   ├── services/            # API + notifications
│   │   ├── context/             # Auth context
│   │   ├── navigation/          # Tab navigator
│   │   └── utils/               # Constants
│   └── package.json
└── README.md
```

---

## 🚀 Quick Start

### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
# Edit .env and add your GROQ_API_KEY

# Run the server
python run.py
```

Server starts at: **http://localhost:8000**
Swagger docs: **http://localhost:8000/docs**

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start Expo
npx expo start
```

### 3. Background Workers (Optional — requires Redis)

```bash
cd backend
docker run -d -p 6379:6379 redis
# Start Celery worker
celery -A app.workers.celery_app worker --loglevel=info

# Start Celery beat (scheduler)
celery -A app.workers.celery_app beat --loglevel=info
```

---

## 🔑 Environment Variables

| Variable | Description |
|----------|-------------|
| `GROQ_API_KEY` | Groq API key for ChatGroq LLM |
| `FIREBASE_CREDENTIALS_PATH` | Path to Firebase service account JSON |
| `REDIS_URL` | Redis URL for Celery broker |
| `DATABASE_URL` | SQLite database path |
| `WHISPER_MODEL` | Whisper model size (tiny/base/small) |

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/patients` | Create patient |
| GET | `/patients/{id}` | Get patient |
| GET | `/patients` | List all patients |
| PUT | `/patients/{id}` | Update patient |
| DELETE | `/patients/{id}` | Delete patient |
| POST | `/visits` | Create visit |
| GET | `/visits/{patient_id}` | Get visits |
| POST | `/prescriptions` | Create prescription (triggers AI schedule) |
| GET | `/prescriptions/{patient_id}` | Get prescriptions |
| GET | `/medications/today/{patient_id}` | Today's schedule |
| POST | `/medications/mark-taken` | Mark medication taken |
| GET | `/medications/missed/{patient_id}` | Missed medications |
| GET | `/notifications/{patient_id}` | Get notifications |
| POST | `/notifications/snooze` | Snooze notification |
| PUT | `/notifications/settings/{patient_id}` | Toggle notifications |
| POST | `/ai/query` | AI chat query |
| POST | `/ai/voice-query` | Voice query (audio → AI → audio) |

---

## 🤖 AI Agent

The system uses a **single LangChain agent** with 4 tools:

1. `get_patient_prescriptions` — Fetch active prescriptions
2. `get_today_schedule` — Fetch today's medication schedule
3. `mark_medication_taken` — Mark medication as taken
4. `get_missed_notifications` — Get missed medications

All AI responses are **grounded in real patient data** — no hallucination.

---

## 📱 Mobile Screens

1. **Patient Dashboard** — Today's schedule + notifications + mark done
2. **Doctor Portal** — Create prescriptions + view patient records
3. **Chat Assistant** — Text-based AI Q&A
4. **Voice Assistant** — Record voice → AI response + audio playback
5. **Caretaker Dashboard** — Missed medications + alerts
