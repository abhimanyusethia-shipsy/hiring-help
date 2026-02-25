import json
import os
import re
import uuid
from datetime import datetime
from io import BytesIO
from pathlib import Path

import httpx
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

try:
    import PyPDF2
except ImportError:
    PyPDF2 = None

BASE_DIR = Path(__file__).parent
CONFIG_FILE = BASE_DIR / "config.json"
JDS_STORE = BASE_DIR / "jds_store.json"
GENERATED_JDS_DIR = BASE_DIR / "generated_jds"
GENERATED_JDS_DIR.mkdir(exist_ok=True)

app = FastAPI(title="Hiring Help API")

# Allow all origins for demo; restrict via ALLOWED_ORIGINS env var in production
_raw_origins = os.environ.get("ALLOWED_ORIGINS", "*")
_origins = _raw_origins.split(",") if _raw_origins != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=_raw_origins != "*",
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Config helpers ─────────────────────────────────────────────────────────────

def load_config() -> dict:
    cfg = {}
    if CONFIG_FILE.exists():
        cfg = json.loads(CONFIG_FILE.read_text())
    # Env vars override config file (used when deployed on Render)
    if os.environ.get("OPENROUTER_API_KEY"):
        cfg["api_key"] = os.environ["OPENROUTER_API_KEY"]
    if os.environ.get("DEFAULT_MODEL"):
        cfg.setdefault("model", os.environ["DEFAULT_MODEL"])
    return cfg


def save_config(data: dict):
    CONFIG_FILE.write_text(json.dumps(data, indent=2))


# ── JD store helpers ───────────────────────────────────────────────────────────

def load_jds() -> list:
    if JDS_STORE.exists():
        return json.loads(JDS_STORE.read_text())
    return []


def save_jds(jds: list):
    JDS_STORE.write_text(json.dumps(jds, indent=2))


# ── Settings endpoints ─────────────────────────────────────────────────────────

@app.get("/api/settings")
def get_settings():
    cfg = load_config()
    return {
        "has_api_key": bool(cfg.get("api_key")),
        "model": cfg.get("model", "anthropic/claude-3.5-sonnet"),
    }


@app.post("/api/settings")
async def post_settings(payload: dict):
    cfg = load_config()
    if "api_key" in payload:
        cfg["api_key"] = payload["api_key"]
    if "model" in payload:
        cfg["model"] = payload["model"]
    save_config(cfg)
    return {"ok": True}


# ── Text extraction ────────────────────────────────────────────────────────────

def extract_text_from_file(file_bytes: bytes, filename: str) -> str:
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        if PyPDF2 is None:
            return ""
        reader = PyPDF2.PdfReader(BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages)
    elif ext in (".docx", ".doc"):
        doc = Document(BytesIO(file_bytes))
        return "\n".join(p.text for p in doc.paragraphs)
    return ""


# ── LLM call ──────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are an expert HR professional who writes compelling job descriptions.
Return ONLY valid JSON — no markdown fences, no explanation."""

JD_PROMPT_TEMPLATE = """Create a professional job description with the following details:

Role Name: {role_name}
Designation: {designation}
Department: {department}
Years of Experience Required: {years_experience}
Ideal Candidate Profile: {ideal_candidate}
{format_section}

Return ONLY this JSON structure (no markdown, no extra text):
{{
  "title": "Full Job Title",
  "sections": [
    {{ "heading": "About the Role", "content": "A compelling paragraph about the role..." }},
    {{ "heading": "Key Responsibilities", "content": ["responsibility 1", "responsibility 2", "..."] }},
    {{ "heading": "Required Qualifications", "content": ["qualification 1", "qualification 2", "..."] }},
    {{ "heading": "Preferred Qualifications", "content": ["preferred 1", "preferred 2", "..."] }},
    {{ "heading": "What We Offer", "content": ["benefit 1", "benefit 2", "..."] }}
  ]
}}"""


def extract_json(text: str) -> dict:
    # Direct parse
    try:
        return json.loads(text.strip())
    except json.JSONDecodeError:
        pass

    # Strip markdown fences
    stripped = re.sub(r"```(?:json)?\s*", "", text).strip().rstrip("`").strip()
    try:
        return json.loads(stripped)
    except json.JSONDecodeError:
        pass

    # Regex fallback: find outermost { ... }
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass

    raise ValueError("Could not extract valid JSON from LLM response")


async def call_llm(prompt: str, api_key: str, model: str) -> dict:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "Hiring Help",
    }
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.7,
    }
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json=payload,
        )
    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"LLM API error {response.status_code}: {response.text[:500]}",
        )
    data = response.json()
    content = data["choices"][0]["message"]["content"]
    return extract_json(content)


# ── DOCX generation ────────────────────────────────────────────────────────────

BLUE = RGBColor(0x25, 0x63, 0xEB)
GRAY = RGBColor(0x47, 0x55, 0x69)


def add_horizontal_rule(doc: Document):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(6)
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "6")
    bottom.set(qn("w:space"), "1")
    bottom.set(qn("w:color"), "2563EB")
    pBdr.append(bottom)
    pPr.append(pBdr)


def generate_docx(jd_data: dict, department: str, years_experience: str) -> bytes:
    doc = Document()

    # Margins
    for section in doc.sections:
        section.left_margin = Inches(1.25)
        section.right_margin = Inches(1.25)
        section.top_margin = Inches(1.0)
        section.bottom_margin = Inches(1.0)

    # Default font
    doc.styles["Normal"].font.name = "Calibri"
    doc.styles["Normal"].font.size = Pt(11)

    # Title
    title_para = doc.add_paragraph()
    title_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_run = title_para.add_run(jd_data.get("title", "Job Description"))
    title_run.font.size = Pt(22)
    title_run.font.bold = True
    title_run.font.color.rgb = BLUE
    title_run.font.name = "Calibri"

    # Metadata line
    meta_para = doc.add_paragraph()
    meta_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    meta_text = f"{department}  |  {years_experience} years experience"
    meta_run = meta_para.add_run(meta_text)
    meta_run.font.size = Pt(10)
    meta_run.font.color.rgb = GRAY
    meta_run.font.name = "Calibri"

    # Horizontal rule
    add_horizontal_rule(doc)

    # Sections
    for section_data in jd_data.get("sections", []):
        heading = section_data.get("heading", "")
        content = section_data.get("content", "")

        # Section heading
        h_para = doc.add_paragraph()
        h_para.paragraph_format.space_before = Pt(12)
        h_para.paragraph_format.space_after = Pt(4)
        h_run = h_para.add_run(heading.upper())
        h_run.font.size = Pt(11)
        h_run.font.bold = True
        h_run.font.color.rgb = BLUE
        h_run.font.name = "Calibri"

        # Content
        if isinstance(content, list):
            for item in content:
                bullet = doc.add_paragraph(style="List Bullet")
                bullet.paragraph_format.space_after = Pt(2)
                run = bullet.add_run(str(item))
                run.font.size = Pt(11)
                run.font.name = "Calibri"
        else:
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(6)
            run = p.add_run(str(content))
            run.font.size = Pt(11)
            run.font.name = "Calibri"

    # Footer
    for section in doc.sections:
        footer = section.footer
        footer_para = footer.paragraphs[0]
        footer_para.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        footer_run = footer_para.add_run(
            f"Generated on {datetime.now().strftime('%B %d, %Y')}"
        )
        footer_run.font.size = Pt(9)
        footer_run.font.color.rgb = GRAY
        footer_run.font.name = "Calibri"

    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


# ── JD endpoints ───────────────────────────────────────────────────────────────

@app.post("/api/jd/create")
async def create_jd(
    role_name: str = Form(...),
    designation: str = Form(...),
    department: str = Form(...),
    years_experience: str = Form(...),
    ideal_candidate: str = Form(...),
    jd_format_file: UploadFile = File(None),
):
    cfg = load_config()
    api_key = cfg.get("api_key")
    if not api_key:
        raise HTTPException(status_code=400, detail="API key not configured. Open Settings to add your OpenRouter API key.")

    model = cfg.get("model", "anthropic/claude-3.5-sonnet")

    # Extract format reference text
    format_section = ""
    if jd_format_file and jd_format_file.filename:
        file_bytes = await jd_format_file.read()
        extracted = extract_text_from_file(file_bytes, jd_format_file.filename)
        if extracted.strip():
            truncated = extracted[:3000]
            format_section = f"\nReference JD Format (use this structure as inspiration):\n---\n{truncated}\n---"

    prompt = JD_PROMPT_TEMPLATE.format(
        role_name=role_name,
        designation=designation,
        department=department,
        years_experience=years_experience,
        ideal_candidate=ideal_candidate,
        format_section=format_section,
    )

    jd_data = await call_llm(prompt, api_key, model)

    docx_bytes = generate_docx(jd_data, department, years_experience)

    jd_id = str(uuid.uuid4())
    filename = f"{jd_id}.docx"
    file_path = GENERATED_JDS_DIR / filename
    file_path.write_bytes(docx_bytes)

    record = {
        "id": jd_id,
        "title": jd_data.get("title", role_name),
        "role_name": role_name,
        "designation": designation,
        "department": department,
        "years_experience": years_experience,
        "filename": filename,
        "created_at": datetime.now().isoformat(),
    }

    jds = load_jds()
    jds.insert(0, record)
    save_jds(jds)

    return record


@app.get("/api/jd/list")
def list_jds():
    return load_jds()


@app.get("/api/jd/{jd_id}/download")
def download_jd(jd_id: str):
    jds = load_jds()
    record = next((j for j in jds if j["id"] == jd_id), None)
    if not record:
        raise HTTPException(status_code=404, detail="JD not found")
    file_path = GENERATED_JDS_DIR / record["filename"]
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    safe_title = re.sub(r"[^\w\s-]", "", record["title"]).strip().replace(" ", "_")
    return FileResponse(
        path=str(file_path),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=f"{safe_title}.docx",
    )


@app.delete("/api/jd/{jd_id}")
def delete_jd(jd_id: str):
    jds = load_jds()
    record = next((j for j in jds if j["id"] == jd_id), None)
    if not record:
        raise HTTPException(status_code=404, detail="JD not found")
    file_path = GENERATED_JDS_DIR / record["filename"]
    if file_path.exists():
        file_path.unlink()
    updated = [j for j in jds if j["id"] != jd_id]
    save_jds(updated)
    return {"ok": True}
