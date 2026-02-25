# Hiring Help — JD Maker

A local-first webapp for generating polished Job Description documents (DOCX) using AI.

## Setup

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

API runs at `http://localhost:8000`. Docs at `http://localhost:8000/docs`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

App runs at `http://localhost:5173`.

## First-time configuration

1. Open the app in your browser
2. Click **⚙ Settings** in the header
3. Enter your [OpenRouter](https://openrouter.ai) API key
4. (Optional) Change the model — default is `anthropic/claude-3.5-sonnet`
5. Click **Save Settings**

## Usage

1. Go to the **Create New JD** tab
2. Fill in the role details and ideal candidate profile
3. Optionally upload a PDF or DOCX as a format reference
4. Click **Create JD** and wait ~15–30 seconds
5. The app auto-switches to **Review JDs** where you can download or delete your JDs

## Project structure

```
hiring-help/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── requirements.txt
│   ├── config.json          # gitignored — stores API key + model
│   ├── jds_store.json       # gitignored — JD metadata
│   └── generated_jds/      # gitignored — DOCX files
└── frontend/
    └── src/
        ├── App.jsx
        ├── components/
        │   ├── JDMaker/
        │   └── Settings.jsx
        └── api.js
```
