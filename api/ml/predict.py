"""
GO RESUME — Career Intelligence prediction endpoint

POST /api/ml/predict

Combines:
1. a transparent Naive Bayes role classifier, and
2. role-specific skill coverage to estimate career fit and skill gaps.

The displayed confidence is a relative model score, not a calibrated probability.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
MODEL = json.loads((BASE / "ml" / "career_intelligence" / "model.json").read_text(encoding="utf-8"))
ROLE_PROFILES = json.loads((BASE / "ml" / "career_intelligence" / "role_profiles.json").read_text(encoding="utf-8"))["roles"]
SESSION_COOKIE = "go_resume_session"
TEMPERATURE = 8.0


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z][a-z0-9+#.-]*", str(text).lower())


def normalize(text: str) -> str:
    value = str(text or "").lower()
    value = value.replace("nodejs", "node.js")
    value = value.replace("nextjs", "next.js")
    value = value.replace("scikit learn", "scikit-learn")
    value = re.sub(r"[^a-z0-9+#./-]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def skill_present(skill: str, resume_text: str, resume_tokens: set[str]) -> bool:
    target = normalize(skill)
    if not target:
        return False
    if target in resume_text:
        return True
    # For single-word skills, token matching is stricter than substring matching.
    return len(target.split()) == 1 and target in resume_tokens


def cookie_value(header: str, name: str) -> str:
    for part in str(header or "").split(";"):
        key, sep, value = part.strip().partition("=")
        if sep and key == name:
            return urllib.parse.unquote(value)
    return ""


def supabase_url() -> str:
    value = str(os.environ.get("SUPABASE_URL", "")).strip().rstrip("/")
    return re.sub(r"/rest/v1/?$", "", value)


def supabase_key() -> str:
    return (
        os.environ.get("SUPABASE_SECRET_KEY")
        or os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        or ""
    ).strip()


def authenticated(request: BaseHTTPRequestHandler) -> bool:
    token = cookie_value(request.headers.get("Cookie", ""), SESSION_COOKIE)
    key = supabase_key()
    base = supabase_url()
    if not token or not key or not base:
        return False

    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = datetime.now(timezone.utc).isoformat()
    query = urllib.parse.urlencode({
        "select": "user_id",
        "token_hash": f"eq.{token_hash}",
        "expires_at": f"gt.{now}",
        "limit": "1",
    })
    req = urllib.request.Request(
        f"{base}/rest/v1/auth_sessions?{query}",
        headers={"apikey": key, "Accept": "application/json"},
    )
    if not key.startswith("sb_secret_"):
        req.add_header("Authorization", f"Bearer {key}")

    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            rows = json.loads(response.read().decode("utf-8"))
            return bool(rows and rows[0].get("user_id"))
    except Exception:
        return False


def flatten(value, depth=0) -> str:
    if value is None or depth > 3:
        return ""
    if isinstance(value, (str, int, float, bool)):
        return str(value)
    if isinstance(value, list):
        return " ".join(flatten(item, depth + 1) for item in value)
    if isinstance(value, dict):
        return " ".join(f"{key} {flatten(item, depth + 1)}" for key, item in value.items())
    return ""


def predict_roles(text: str, top_k=3) -> list[dict]:
    tokens = set(tokenize(text))
    scores = {}

    for role in MODEL["classes"]:
        score = math.log(max(float(MODEL["class_priors"].get(role, 0.0001)), 1e-12))
        weights = MODEL["weights"].get(role, {})
        score += sum(float(weights.get(token, 0.0)) for token in tokens)
        scores[role] = score

    max_score = max(scores.values())
    exp_scores = {role: math.exp((score - max_score) / TEMPERATURE) for role, score in scores.items()}
    normalizer = sum(exp_scores.values()) or 1.0

    ranked = sorted(
        ({"role": role, "confidence": round(exp_scores[role] / normalizer * 100, 2)} for role in scores),
        key=lambda item: item["confidence"],
        reverse=True,
    )
    return ranked[:top_k]


def role_fit(role: str, text: str) -> dict:
    profile = ROLE_PROFILES.get(role, {})
    required = profile.get("required", [])
    preferred = profile.get("preferred", [])
    normalized = normalize(text)
    tokens = set(tokenize(normalized))

    matched_required = [skill for skill in required if skill_present(skill, normalized, tokens)]
    missing_required = [skill for skill in required if skill not in matched_required]
    matched_preferred = [skill for skill in preferred if skill_present(skill, normalized, tokens)]
    missing_preferred = [skill for skill in preferred if skill not in matched_preferred]

    required_score = (len(matched_required) / len(required) * 70) if required else 0
    preferred_score = (len(matched_preferred) / len(preferred) * 30) if preferred else 0
    fit_score = round(min(100, required_score + preferred_score), 1)

    return {
        "careerFit": fit_score,
        "matchedSkills": matched_required + matched_preferred,
        "missingSkills": missing_required,
        "recommendedSkills": missing_required[:4] + missing_preferred[:2],
        "requiredCoverage": round(len(matched_required) / len(required) * 100, 1) if required else 100,
        "preferredCoverage": round(len(matched_preferred) / len(preferred) * 100, 1) if preferred else 100,
    }


def build_predictions(text: str) -> list[dict]:
    predictions = predict_roles(text)
    for prediction in predictions:
        prediction.update(role_fit(prediction["role"], text))
    return predictions


def response(handler: BaseHTTPRequestHandler, status: int, body: dict):
    payload = json.dumps(body).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    handler.wfile.write(payload)


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if not authenticated(self):
            response(self, 401, {"error": "You must be signed in."})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 150_000:
                response(self, 400, {"error": "Invalid request body."})
                return

            body = json.loads(self.rfile.read(length).decode("utf-8"))
            resume = body.get("resume") or {}
            text = flatten(resume)

            if len(text.strip()) < 20:
                response(self, 400, {"error": "Not enough resume information to predict a career role."})
                return

            predictions = build_predictions(text)
            top = predictions[0]
            response(self, 200, {
                "model": MODEL["algorithm"],
                "modelVersion": MODEL["version"],
                "trainingDocuments": MODEL["training_documents"],
                "predictions": predictions,
                "topRole": top["role"],
                "careerFit": top["careerFit"],
                "skillGaps": top["missingSkills"],
            })
        except json.JSONDecodeError:
            response(self, 400, {"error": "Request body must be valid JSON."})
        except Exception as exc:
            print("Career Intelligence error:", repr(exc))
            response(self, 500, {"error": "Career Intelligence prediction failed."})

    def do_GET(self):
        response(self, 200, {
            "service": "GO RESUME Career Intelligence",
            "model": MODEL["algorithm"],
            "modelVersion": MODEL["version"],
            "trainingDocuments": MODEL["training_documents"],
            "roles": MODEL["classes"],
        })
