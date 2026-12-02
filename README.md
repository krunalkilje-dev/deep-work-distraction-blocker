# Deep Work — Distraction Blocker

**Deep Work** is a productivity-focused Chrome Extension designed to help users eliminate digital distractions, manage focus sessions, and build better work habits.

It combines a Pomodoro timer, intelligent website blocking, temporary website access, and productivity analytics through a Python FastAPI backend.

## Features

### Website Blocking
- Block distracting websites during focus sessions.
- Hard Block: Prevent access to selected websites.
- Soft Block: Allow temporary access after specifying a task.
- Automatic expiration of temporary access.
- Notifications at 25%, 50%, and 75% of temporary access time.
- Manage blocked websites and blocking rules.

### Pomodoro Focus Timer
- Focus, short-break, and long-break sessions.
- Automatic transitions between timer phases.
- Customizable focus and break durations.
- Chrome alarms for background timer management.

### Backend & Analytics
- FastAPI-powered REST API.
- SQLite database integration using SQLAlchemy.
- Track blocked website attempts.
- Record completed focus sessions.
- Store user-specific timer settings.
- Retrieve productivity analytics.

## Technology Stack

| Component | Technologies |
|---|---|
| Browser Extension | JavaScript, HTML, CSS |
| Extension Platform | Chrome Extension Manifest V3 |
| Backend | Python, FastAPI |
| Database | SQLite |
| ORM | SQLAlchemy |
| Data Validation | Pydantic |
| Background Processing | Chrome Service Worker, Alarms API |

## Project Structure

```text
deep-work-distraction-blocker/
│
├── backend/
│   ├── app/
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── schemas.py
│   └── requirements.txt
│
├── api.js
├── background.js
├── blocked.html
├── icon128.png
├── manifest.json
├── popup.css
├── popup.html
├── popup.js
├── soft-access.html
├── soft-access.js
│
├── .gitignore
└── README.md
```

## Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/deep-work-distraction-blocker.git
```

### 2. Install the Chrome Extension

1. Open Google Chrome.
2. Navigate to `chrome://extensions/`.
3. Enable Developer Mode.
4. Click **Load unpacked**.
5. Select the cloned project folder containing `manifest.json`.
6. Pin Deep Work to your Chrome toolbar.

### 3. Set up the FastAPI backend

Open a terminal inside the project directory:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 4. Start the backend

```bash
uvicorn app.main:app --reload
```

The backend will run at:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

Health check:

`http://127.0.0.1:8000/api/health`

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Backend health check |
| GET | `/api/sites` | Retrieve blocked websites |
| POST | `/api/sites` | Add or update a website |
| DELETE | `/api/sites/{domain}` | Remove a website |
| DELETE | `/api/sites` | Clear all websites |
| GET | `/api/settings` | Retrieve user settings |
| PUT | `/api/settings` | Update user settings |
| POST | `/api/sessions` | Record focus sessions |
| POST | `/api/block-events` | Record blocked attempts |
| GET | `/api/analytics` | Retrieve productivity analytics |

## Database

Deep Work uses SQLite with SQLAlchemy.

The database is created automatically when the FastAPI application starts.

The local database file is not included in the repository. A fresh database is initialized when the backend runs.

## Future Improvements

- Machine Learning-powered productivity insights.
- Advanced analytics dashboard.
- Cloud synchronization.
- Cross-device focus tracking.
- Improved productivity recommendations.

## Project Information

**Project:** Deep Work — Distraction Blocker  
**Category:** Productivity / Software Development  
**Architecture:** Chrome Extension + REST API Backend

## Author

**Krunal Kilje**

---

*Built to help people spend less time distracted and more time focused.*