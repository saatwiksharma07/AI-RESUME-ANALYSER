// GO RESUME — persistent analysis history API
// Stores compact report snapshots for the authenticated user.
// Raw resume text/files are never persisted by this endpoint.

const { json, supabase, getCurrentUser } = require("../_auth");

function methodNotAllowed(res) {
  res.setHeader("Allow", "GET, POST, DELETE");
  return json(res, 405, { error: "Method not allowed." });
}

function clampScore(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(100, Math.round(number)));
}

function safeFileName(value) {
  const name = String(value || "Resume.pdf").trim().replace(/[\\/:*?\"<>|]+/g, "-");
  return name.slice(0, 255) || "Resume.pdf";
}

function compactReport(body) {
  const source = body && typeof body.report === "object" ? body.report : {};
  const resume = source.resumeScoreResult || {};
  const career = source.careerProfileResult || {};
  const github = source.githubAnalysis || null;
  const metrics = github?.metrics || {};

  return {
    resumeSections: resume.sections || {},
    resumeFeedback: Array.isArray(resume.feedback) ? resume.feedback.slice(0, 12) : [],
    careerSections: source.careerSections || career.sections || {},
    careerGrade: String(source.careerProfileGrade || career.grade || source.grade || "").slice(0, 20),
    feedback: Array.isArray(source.feedback) ? source.feedback.slice(0, 12) : [],
    github: github ? {
      available: Boolean(github.available),
      verified: github.verified !== false,
      metrics: {
        publicRepos: Number(metrics.publicRepos) || 0,
        followers: Number(metrics.followers) || 0,
        totalStars: Number(metrics.totalStars) || 0,
        readmeCoverage: clampScore(metrics.readmeCoverage) || 0,
        matchedResumeProjects: Number(metrics.matchedResumeProjects) || 0,
        matchingResumeSkills: Number(metrics.matchingResumeSkills) || 0
      }
    } : null
  };
}

async function currentUser(req, res) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      json(res, 401, { error: "You must be signed in." });
      return null;
    }
    return user;
  } catch (error) {
    console.error("Analysis history auth error:", error);
    json(res, 500, { error: "Unable to verify your session." });
    return null;
  }
}

module.exports = async function handler(req, res) {
  if (!["GET", "POST", "DELETE"].includes(req.method)) return methodNotAllowed(res);

  const user = await currentUser(req, res);
  if (!user) return;

  try {
    if (req.method === "GET") {
      const rows = await supabase(
        `analysis_history?select=id,file_name,resume_score,career_profile_score,job_match_score,report_json,created_at&user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=20`
      );
      return json(res, 200, { analyses: Array.isArray(rows) ? rows : [] });
    }

    if (req.method === "DELETE") {
      const id = String(req.query?.id || "").trim();
      if (!id || !/^[0-9a-f-]{20,}$/i.test(id)) return json(res, 400, { error: "Invalid analysis id." });
      await supabase(`analysis_history?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
      });
      return json(res, 200, { deleted: true });
    }

    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    body = body || {};

    const resumeScore = clampScore(body.resumeScore);
    const careerScore = clampScore(body.careerProfileScore);
    if (resumeScore === null || careerScore === null) {
      return json(res, 400, { error: "A valid resume score and career profile score are required." });
    }

    const jobMatchScore = clampScore(body.jobMatchScore);
    const row = await supabase("analysis_history", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: user.id,
        file_name: safeFileName(body.fileName),
        resume_score: resumeScore,
        career_profile_score: careerScore,
        job_match_score: jobMatchScore,
        report_json: compactReport(body)
      })
    });

    return json(res, 201, { analysis: Array.isArray(row) ? row[0] : row });
  } catch (error) {
    console.error("Analysis history error:", error);
    return json(res, 500, { error: "Unable to save or load analysis history." });
  }
};
