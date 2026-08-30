// GO RESUME — AI career analysis endpoint
// Gemini is called server-side so the API key never reaches the browser.

const { json, getCurrentUser } = require("../_auth");

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    headline: { type: "string" },
    executiveSummary: { type: "string" },
    strengths: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 5 },
    priorityFixes: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 6 },
    rewrittenSummary: { type: "string" },
    bulletRewrites: {
      type: "array",
      items: {
        type: "object",
        properties: {
          original: { type: "string" },
          improved: { type: "string" },
          reason: { type: "string" }
        },
        required: ["original", "improved", "reason"]
      },
      maxItems: 5
    },
    skillGaps: { type: "array", items: { type: "string" }, maxItems: 8 },
    thirtyDayPlan: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 6 }
  },
  required: [
    "headline",
    "executiveSummary",
    "strengths",
    "priorityFixes",
    "rewrittenSummary",
    "bulletRewrites",
    "skillGaps",
    "thirtyDayPlan"
  ]
};

function clampText(value, max) {
  return String(value || "").slice(0, max);
}

function cleanArray(value, maxItems, maxLength = 500) {
  return Array.isArray(value)
    ? value.slice(0, maxItems).map(item => clampText(item, maxLength)).filter(Boolean)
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

Return a concise but useful coaching report. The rewritten summary must only use facts present in the supplied resume data. Bullet rewrites should improve impact using the same facts; never fabricate numbers. Skill gaps should be framed as skills worth learning or demonstrating, not claims that the candidate already has them. The 30-day plan should contain concrete weekly actions.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA
        }
      })
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Gemini API error:", response.status, payload);
      return json(res, 502, { error: "The AI coach could not complete the analysis right now." });
    }

    const text = payload?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!text) return json(res, 502, { error: "The AI coach returned an empty response." });

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      console.error("Gemini JSON parse error:", error, text.slice(0, 500));
      return json(res, 502, { error: "The AI coach returned an invalid structured response." });
    }

    return json(res, 200, { model: MODEL, coaching: validateResult(parsed) });
  } catch (error) {
    console.error("AI coaching error:", error);
    return json(res, 500, { error: "Unable to generate AI coaching right now." });
  }
};
