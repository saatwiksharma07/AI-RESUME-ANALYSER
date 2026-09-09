// GO RESUME — AI career analysis endpoint
// Gemini is called server-side so the API key never reaches the browser.
const { json, getCurrentUser } = require("../_auth");
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
function clampText(value, max) { return String(value || "").slice(0, max); }
function evidenceText(value, depth = 0) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (depth > 3) return "";
  if (Array.isArray(value)) return value.map(item => evidenceText(item, depth + 1)).filter(Boolean).join("; ");
  if (typeof value === "object") {
    const preferredOrder = ["title", "name", "degree", "role", "position", "company", "organization", "college", "university", "institution", "year", "startYear", "endYear", "date", "duration", "cgpa", "gpa", "description", "summary", "details", "technologies", "skills", "bullets", "achievements", "url", "repository"];
    const entries = [], used = new Set();
    for (const key of preferredOrder) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        const item = evidenceText(value[key], depth + 1);
        if (item) entries.push(`${key}: ${item}`);
        used.add(key);
      }
    }
    for (const [key, item] of Object.entries(value)) {
      if (used.has(key)) continue;
      const itemText = evidenceText(item, depth + 1);
      if (itemText) entries.push(`${key}: ${itemText}`);
    }
    return entries.join(" | ");
  }
  return "";
}
function cleanArray(value, maxItems, maxLength = 500) {
  return Array.isArray(value) ? value.slice(0, maxItems).map(item => clampText(evidenceText(item), maxLength)).filter(Boolean) : [];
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
    positions: cleanArray(resume.positions, 20, 600),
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
      projectMatches: Array.isArray(github.projectMatches) ? github.projectMatches.slice(0, 8).map(match => ({
        projectTitle: clampText(match.projectTitle, 160),
        repository: clampText(match.repository, 160),
        confidence: Number(match.confidence) || 0,
        reasons: cleanArray(match.reasons, 4, 250)
      })) : []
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
    bulletRewrites: Array.isArray(output.bulletRewrites) ? output.bulletRewrites.slice(0, 8).map(item => ({
      original: clampText(item?.original, 500),
      improved: clampText(item?.improved, 700),
      why: clampText(item?.why ?? item?.reason, 500)
    })) : [],
    skillGaps: cleanArray(output.skillGaps, 10, 300),
    thirtyDayPlan: cleanArray(output.thirtyDayPlan, 6, 600)
  };
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed." });
  try {
    // AI coaching is a user-data feature. Do not allow anonymous callers to
    // spend the server-side Gemini quota or submit another user's analysis.
    const user = await getCurrentUser(req);
    if (!user) return json(res, 401, { error: "You must be signed in to use AI Coaching." });
    if (!GEMINI_API_KEY) return json(res, 503, { error: "AI coaching is not configured." });

    const body = req.body || {};
    // The UI historically used `resumeData`; accept `resume` as the canonical
    // name while keeping the older payload shape backwards compatible.
    const resume = compactResume(body.resume || body.resumeData);
    const scores = compactScores(body.analysis);
    const prompt = `You are GO RESUME Career Coach. Analyze only the evidence supplied below. Never invent jobs, projects, metrics, skills, education, awards or achievements. If evidence is missing, say so. Give practical, truthful career advice. Return ONLY valid JSON with keys: headline, executiveSummary, strengths, priorityFixes, rewrittenSummary, bulletRewrites, skillGaps, thirtyDayPlan. Resume: ${JSON.stringify(resume)} Scores: ${JSON.stringify(scores)}`;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 }
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return json(res, 502, { error: payload?.error?.message || "Gemini request failed." });
    const raw = payload?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("") || "";
    let parsed;
    try { parsed = JSON.parse(raw); } catch (_) { return json(res, 502, { error: "AI returned an invalid response." }); }
    return json(res, 200, { model: MODEL, coaching: validateResult(parsed) });
  } catch (error) {
    return json(res, error.statusCode || 500, { error: error.message || "AI coaching failed." });
  }
};
