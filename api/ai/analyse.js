// GO RESUME — AI career analysis endpoint
// Gemini is called server-side so the API key never reaches the browser.

const { json, getCurrentUser } = require("../_auth");

const MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

function clampText(value, max) {
  return String(value || "").slice(0, max);
}

// Resume extractors intentionally return structured objects. Never coerce those
// objects directly with String(), because that produces the useless "[object Object]".
function evidenceText(value, depth = 0) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (depth > 3) return "";

  if (Array.isArray(value)) {
    return value
      .map(item => evidenceText(item, depth + 1))
      .filter(Boolean)
      .join("; ");
  }

  if (typeof value === "object") {
    const preferredOrder = [
      "title", "name", "degree", "role", "position", "company", "organization",
      "college", "university", "institution", "year", "startYear", "endYear",
      "date", "cgpa", "gpa", "description", "summary", "details", "technologies",
      "skills", "bullets", "achievements", "url", "repository"
    ];

    const entries = [];
    const used = new Set();

    for (const key of preferredOrder) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        const text = evidenceText(value[key], depth + 1);
        if (text) entries.push(`${key}: ${text}`);
        used.add(key);
      }
    }

    for (const [key, item] of Object.entries(value)) {
      if (used.has(key)) continue;
      const text = evidenceText(item, depth + 1);
      if (text) entries.push(`${key}: ${text}`);
    }

    return entries.join(" | ");
  }

  return "";
}

function cleanArray(value, maxItems, maxLength = 500) {
  return Array.isArray(value)
    ? value
        .slice(0, maxItems)
        .map(item => clampText(evidenceText(item), maxLength))
        .filter(Boolean)
    : [];
}

function compactResume(input) {
  const resume = input && typeof input === "object" ? input : {};
  return {
    name: clampText(resume.name, 120),
    summary: clampText(resume.summary, 1800),
    skills: cleanArray(resume.skills, 80, 100),
    education: cleanArray(resume.education, 12, 600),
    experience: cleanArray(resume.experience, 12, 1200),
    projects: cleanArray(resume.projects, 12, 1000),
    certifications: cleanArray(resume.certifications, 20, 300),
    achievements: cleanArray(resume.achievements, 20, 400),
    languages: cleanArray(resume.languages, 20, 100)
  };
}

function compactScores(input) {
  const result = input && typeof input === "object" ? input : {};
  const resume = result.resumeScoreResult || {};
  const career = result.careerProfileResult || {};
  const github = result.githubAnalysis || null;
  return {
    resumeScore: Number(result.resumeScore) || Number(resume.total) || 0,
    careerProfileScore: Number(result.careerProfileScore) || Number(career.total) || 0,
    resumeSections: resume.sections || {},
    careerSections: result.careerSections || career.sections || {},
    ruleBasedFeedback: cleanArray(result.feedback, 10),
    github: github ? {
      available: Boolean(github.available),
      verified: github.verified !== false,
      metrics: github.metrics || {},
      projectMatches: Array.isArray(github.projectMatches)
        ? github.projectMatches.slice(0, 8).map(match => ({
            projectTitle: clampText(match.projectTitle, 160),
            repository: clampText(match.repository, 160),
            confidence: Number(match.confidence) || 0,
            reasons: cleanArray(match.reasons, 4, 250)
          }))
        : []
    } : null
  };
}

function validateResult(result) {
  const output = result && typeof result === "object" ? result : {};
  return {
    headline: clampText(output.headline, 180),
    executiveSummary: clampText(output.executiveSummary, 1200),
    strengths: cleanArray(output.strengths, 5, 500),
    priorityFixes: cleanArray(output.priorityFixes, 6, 500),
    rewrittenSummary: clampText(output.rewrittenSummary, 1200),
    bulletRewrites: Array.isArray(output.bulletRewrites)
      ? output.bulletRewrites.slice(0, 5).map(item => ({
          original: clampText(item?.original, 500),
          improved: clampText(item?.improved, 700),
          reason: clampText(item?.reason, 400)
        })).filter(item => item.original && item.improved)
      : [],
    skillGaps: cleanArray(output.skillGaps, 8, 250),
    thirtyDayPlan: cleanArray(output.thirtyDayPlan, 6, 500)
  };
}

function extractJSON(text) {
  const raw = String(text || "").trim();
  if (!raw) return null;

  const unfenced = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch (_) {
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      return JSON.parse(unfenced.slice(start, end + 1));
    } catch (_) {
      return null;
    }
  }
}

function geminiErrorMessage(payload, status) {
  const message = payload?.error?.message;
  if (message) return clampText(message, 500);
  if (status === 401 || status === 403) return "Gemini rejected the API key. Check GEMINI_API_KEY in Vercel.";
  if (status === 429) return "Gemini rate limit or quota was reached. Try again shortly.";
  return `Gemini request failed (${status}).`;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed." });
  }

  try {
    const user = await getCurrentUser(req);
    if (!user) return json(res, 401, { error: "You must be signed in." });

    if (!GEMINI_API_KEY) {
      return json(res, 503, { error: "AI coaching is not configured yet. Add GEMINI_API_KEY in Vercel." });
    }

    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    body = body || {};

    const resume = compactResume(body.resumeData);
    const scores = compactScores(body.analysis);

    const prompt = `You are GO RESUME's senior career coach. Analyze the candidate data and rule-based scoring below.

Your job is to give practical, truthful career advice. Do not invent employers, degrees, certifications, projects, metrics, technologies, dates, or achievements. If evidence is missing, say so. Do not reward keyword stuffing. Prioritize changes that improve recruiter clarity, ATS readability, evidence quality, and credibility.

Candidate resume data:
${JSON.stringify(resume, null, 2)}

Existing GO RESUME analysis:
${JSON.stringify(scores, null, 2)}

Return ONLY one valid JSON object. Do not use markdown, code fences, or commentary outside the JSON.
Use exactly these keys:
{
  "headline": "short assessment headline",
  "executiveSummary": "concise assessment",
  "strengths": ["3 to 5 strengths"],
  "priorityFixes": ["3 to 6 high-impact fixes"],
  "rewrittenSummary": "fact-based professional summary",
  "bulletRewrites": [{"original":"existing bullet","improved":"stronger version using only the same facts","reason":"why it is better"}],
  "skillGaps": ["skills worth learning or demonstrating next"],
  "thirtyDayPlan": ["4 to 6 concrete actions for the next 30 days"]
}

The rewritten summary must only use facts present in the supplied resume data. Bullet rewrites must never fabricate numbers or achievements. Skill gaps are skills worth learning or demonstrating, not claims that the candidate already has them. Keep every array concise.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error(`Gemini API error (${MODEL}):`, response.status, payload);
      return json(res, 502, { error: geminiErrorMessage(payload, response.status) });
    }

    const text = payload?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    const parsed = extractJSON(text);
    if (!parsed) {
      console.error(`Gemini returned invalid JSON (${MODEL}):`, text?.slice(0, 1000));
      return json(res, 502, { error: "Gemini returned an invalid coaching response. Please try again." });
    }

    return json(res, 200, { model: MODEL, coaching: validateResult(parsed) });
  } catch (error) {
    console.error("AI coaching error:", error);
    return json(res, 500, { error: "Unable to generate AI coaching right now." });
  }
};
