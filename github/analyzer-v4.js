// ============================================
// LIVE GITHUB ANALYZER V5
// ============================================
// Public GitHub REST API only.
// Designed to minimize API calls and fail safely.
// IMPORTANT: a browser-side unauthenticated GitHub API is rate-limited.
// We never convert a rate-limit failure into a zero GitHub score.
// ============================================

const GITHUB_API_V5 = "https://api.github.com";
const GITHUB_CACHE_V5 = "resumeAnalyzer.github.v5.";

function extractGitHubUsernameV4(value) {
    const text = String(value || "").trim();
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i);
    if (match) return match[1].replace(/\.git$/i, "").trim();
    return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(text) ? text : "";
}

async function githubGetV5(path) {
    const response = await fetch(`${GITHUB_API_V5}${path}`, {
        headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        }
    });

    if (response.status === 403 || response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const error = new Error("GitHub API rate limit reached. Live verification is temporarily unavailable.");
        error.code = "RATE_LIMIT";
        error.retryAfter = retryAfter;
        throw error;
    }

    if (!response.ok) {
        const error = new Error(`GitHub API request failed (${response.status}).`);
        error.code = `HTTP_${response.status}`;
        throw error;
    }

    return response.json();
}

async function githubOptionalV5(path) {
    try { return await githubGetV5(path); } catch (_) { return null; }
}

function normV4(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9+#.]+/g, "").replace(/\.js$/i, "js");
}

function tokensV4(value) {
    const stop = new Set(["project","platform","system","application","app","website","web","using","based","powered","the","and","for","with","from","into","this","ai"]);
    return String(value || "").toLowerCase().split(/[^a-z0-9+#.]+/).filter(x => x.length >= 3 && !stop.has(x));
}

function urlV4(value) {
    return String(value || "").trim().replace(/\/$/, "").toLowerCase();
}

function titleRatioV4(project, repo) {
    const title = tokensV4(project.title);
    if (!title.length) return 0;
    const name = String(repo.name || "").toLowerCase();
    const hits = title.filter(t => name.includes(t));
    return hits.length / title.length;
}

function technologyHitsV4(project, repo) {
    const text = [repo.name, repo.description, repo.language, ...(repo.topics || []), ...(repo.__languages || []), repo.__readmeText || ""].join(" ").toLowerCase();
    return (project.technologies || []).map(normV4).filter(Boolean).filter(t => text.replace(/[^a-z0-9+#.]/g, "").includes(t));
}

function matchProjectV4(project, repo) {
    const exact = urlV4(project.github) && urlV4(project.github) === urlV4(repo.html_url);
    if (exact) return { matched: true, confidence: 100, reasons: ["Exact GitHub repository URL is linked in the resume."] };

    const ratio = titleRatioV4(project, repo);
    const techHits = technologyHitsV4(project, repo);
    const repoText = [repo.name, repo.description, ...(repo.topics || []), ...(repo.__languages || []), repo.__readmeText || ""].join(" ").toLowerCase();
    const descTokens = tokensV4(project.description).filter(x => x.length >= 5);
    const descHits = descTokens.filter(x => repoText.includes(x));

    let confidence = 0;
    const reasons = [];

    if (ratio >= 0.75) { confidence += 55; reasons.push("Repository name strongly matches the project title."); }
    else if (ratio >= 0.5) { confidence += 40; reasons.push("Repository name substantially matches the project title."); }
    else if (ratio > 0) { confidence += Math.round(ratio * 20); reasons.push("Some project-title keywords match the repository."); }

    if (techHits.length) {
        confidence += Math.min(30, techHits.length * 10);
        reasons.push(`${techHits.length} resume technologies found in GitHub evidence.`);
    }

    if (descHits.length >= 2) {
        confidence += Math.min(15, descHits.length * 3);
        reasons.push(`${descHits.length} project-description keywords overlap.`);
    }

    if (repo.description) confidence += 2;
    if (repo.__hasReadme) confidence += 3;

    const meaningful = ratio >= 0.5 || techHits.length >= 2 || descHits.length >= 3;
    return { matched: confidence >= 55 && meaningful, confidence: Math.min(100, confidence), reasons };
}

function matchProjectsV4(projects, repos) {
    const candidates = [];

    (projects || []).forEach((project, pi) => {
        repos.filter(r => !r.fork).forEach(repo => {
            const result = matchProjectV4(project, repo);
            if (result.matched) candidates.push({ project, pi, repo, result });
        });
    });

    candidates.sort((a, b) => b.result.confidence - a.result.confidence);
    const usedProjects = new Set();
    const usedRepos = new Set();
    const matches = [];

    for (const item of candidates) {
        const repoKey = String(item.repo.id || item.repo.full_name || item.repo.name);
        if (usedProjects.has(item.pi) || usedRepos.has(repoKey)) continue;
        usedProjects.add(item.pi);
        usedRepos.add(repoKey);
        matches.push({
            projectTitle: item.project.title,
            repository: item.repo.name,
            repositoryUrl: item.repo.html_url,
            confidence: item.result.confidence,
            reasons: item.result.reasons
        });
    }

    return matches.sort((a, b) => b.confidence - a.confidence);
}

function decodeV4(value) {
    try {
        const binary = atob(String(value || "").replace(/\n/g, ""));
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
        return new TextDecoder("utf-8").decode(bytes);
    } catch (_) { return ""; }
}

async function enrichV5(username, repos, projects) {
    // Keep this deliberately small. The old analyzer could make 10+ requests
    // for one resume and quickly exhaust the unauthenticated browser quota.
    const ranked = repos.filter(r => !r.fork).map(repo => {
        let priority = 0;
        for (const project of projects || []) {
            priority = Math.max(priority, titleRatioV4(project, repo) * 100 + technologyHitsV4(project, repo).length * 15);
        }
        return { repo, priority };
    }).sort((a, b) => b.priority - a.priority).slice(0, 3);

    for (const item of ranked) {
        const repo = item.repo;
        const readme = await githubOptionalV5(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/readme`);
        repo.__hasReadme = Boolean(readme && readme.content);
        repo.__readmeText = repo.__hasReadme ? decodeV4(readme.content) : "";

        // Languages is optional. If the API is rate-limited, the README/profile
        // evidence remains usable and the analysis does not become a fake zero.
        const languages = await githubOptionalV5(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/languages`);
        repo.__languages = languages && typeof languages === "object" ? Object.keys(languages) : [];
    }

    return repos;
}

function daysV4(value) {
    if (!value) return Infinity;
    const t = new Date(value).getTime();
    return Number.isNaN(t) ? Infinity : Math.max(0, (Date.now() - t) / 86400000);
}

function scoreV4(profile, repos, resume) {
    let score = 0;
    const feedback = [];
    const strengths = [];
    const originals = repos.filter(r => !r.fork);

    const profileFields = [profile.name, profile.bio, profile.blog, profile.location].filter(Boolean).length;
    if (profileFields >= 3) { score += 2; strengths.push("GitHub profile is well populated."); }
    else if (profileFields >= 1) score += 1;
    else feedback.push("Add a professional GitHub bio and portfolio information.");

    const publicRepos = Number(profile.public_repos || repos.length || 0);
    if (publicRepos >= 8 && originals.length >= 5) score += 2;
    else if (publicRepos >= 3 && originals.length >= 2) score += 1;
    else feedback.push("Build a stronger public portfolio with more polished original repositories.");

    const recent = repos.filter(r => daysV4(r.pushed_at) <= 180).length;
    if (recent >= 3) { score += 2; strengths.push("GitHub shows recent repository activity."); }
    else if (recent >= 1) score += 1;
    else feedback.push("Maintain and update your strongest GitHub projects more regularly.");

    const stars = originals.reduce((sum, r) => sum + Number(r.stargazers_count || 0), 0);
    const meaningful = originals.filter(r => r.description || Number(r.size || 0) > 50 || Number(r.stargazers_count || 0) > 0).length;
    if (stars >= 10 || meaningful >= 5) { score += 2; strengths.push("GitHub contains a meaningful set of original projects."); }
    else if (meaningful >= 2) score += 1;
    else feedback.push("Prioritize a few substantial original projects over many small repositories.");

    const inspected = originals.filter(r => r.__hasReadme !== undefined).slice(0, 3);
    const readmes = inspected.filter(r => r.__hasReadme).length;
    const readmeRatio = inspected.length ? readmes / inspected.length : 0;
    if (readmeRatio >= 0.8) { score += 2; strengths.push("Strong README coverage across inspected project repositories."); }
    else if (readmeRatio >= 0.4) feedback.push("Add clear README files to your most important repositories.");
    else if (inspected.length) feedback.push("Improve repository documentation with README files and project details.");

    const resumeSkills = new Set((resume.skills || []).map(normV4).filter(Boolean));
    const githubTech = new Set();
    repos.forEach(r => {
        if (r.language) githubTech.add(normV4(r.language));
        (r.__languages || []).forEach(l => githubTech.add(normV4(l)));
        (r.topics || []).forEach(t => githubTech.add(normV4(t)));
    });
    let matchingSkills = 0;
    resumeSkills.forEach(s => { if (githubTech.has(s)) matchingSkills++; });
    if (resumeSkills.size && matchingSkills / resumeSkills.size >= 0.2) { score += 2; strengths.push("Public repositories verify several resume technologies."); }
    else if (matchingSkills) { score += 1; feedback.push("Show more of your resume's key technologies in public GitHub projects."); }
    else feedback.push("Public GitHub repositories do not strongly verify the technologies listed on the resume.");

    const projectMatches = matchProjectsV4(resume.projects || [], originals);
    if (projectMatches.length >= 3) { score += 3; strengths.push("Multiple resume projects have strong GitHub evidence."); }
    else if (projectMatches.length >= 2) { score += 2; strengths.push("Several resume projects have identifiable GitHub evidence."); }
    else if (projectMatches.length === 1) { score += 1; feedback.push("Link more resume projects directly to their matching GitHub repositories."); }
    else if ((resume.projects || []).length) feedback.push("No resume project could be confidently matched to a public repository.");

    return {
        available: true,
        score: Math.min(score, 15),
        feedback: [...new Set(feedback)],
        strengths: [...new Set(strengths)],
        projectMatches,
        metrics: {
            username: profile.login,
            publicRepos,
            originalRepos: originals.length,
            followers: Number(profile.followers || 0),
            totalStars: stars,
            recentRepos: recent,
            readmeCoverage: Math.round(readmeRatio * 100),
            matchingResumeSkills: matchingSkills,
            matchedResumeProjects: projectMatches.length,
            languages: [...githubTech]
        }
    };
}

async function analyzeGitHubProfileV4(githubUrl, resume = {}) {
    const username = extractGitHubUsernameV4(githubUrl);
    if (!username) {
        return { available: false, score: null, maxScore: 15, feedback: ["A valid GitHub profile URL was not found in the resume."], strengths: [], metrics: {}, projectMatches: [] };
    }

    const cacheKey = `${GITHUB_CACHE_V5}${username}`;
    try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && parsed.savedAt && Date.now() - parsed.savedAt < 30 * 60 * 1000) return parsed.analysis;
        }
    } catch (_) {}

    try {
        console.log("========== GITHUB ANALYSIS V5 ==========");
        console.log("GitHub Username:", username);
        const profile = await githubGetV5(`/users/${encodeURIComponent(username)}`);
        const repos = await githubGetV5(`/users/${encodeURIComponent(username)}/repos?type=owner&sort=updated&per_page=100`);
        const enriched = await enrichV5(username, repos, resume.projects || []);
        const analysis = { ...scoreV4(profile, enriched, resume), username, profile, repositories: enriched };
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), analysis })); } catch (_) {}
        console.log("GitHub Analysis V5:", analysis);
        console.log("GitHub Score:", analysis.score, "/ 15");
        console.log("Project Matches:", analysis.projectMatches);
        console.log("========================================");
        return analysis;
    } catch (error) {
        console.warn("GitHub analysis could not be completed:", error);
        return {
            available: false,
            username,
            score: null,
            maxScore: 15,
            feedback: [error.message],
            strengths: [],
            metrics: {},
            projectMatches: [],
            errorCode: error.code || "UNKNOWN"
        };
    }
}

function applyGitHubAnalysisToATSResultV4(result, analysis) {
    if (!result || !analysis) return result;

    // Never replace a real score with zero when GitHub is unavailable.
    if (!analysis.available || analysis.score === null || analysis.score === undefined) {
        result.githubAnalysis = analysis;
        result.githubVerificationAvailable = false;
        result.feedback = [...new Set([...(result.feedback || []), ...(analysis.feedback || []).slice(0, 2)])];
        return result;
    }

    const previous = Number(result.sections && result.sections.github || 0);
    const live = Math.max(0, Math.min(15, Number(analysis.score || 0)));
    result.total = Math.max(0, Number(result.total || 0) - previous + live);
    result.percentage = result.total;
    result.sections.github = live;
    result.githubVerificationAvailable = true;
    result.githubAnalysis = analysis;

    const stale = new Set([
        "Add your GitHub profile so recruiters can verify your technical work.",
        "Use a complete GitHub profile URL.",
        "Link more of your strongest projects to GitHub.",
        "Link your projects to GitHub so your technical work can be verified.",
        "Connect GitHub repositories with clearly documented project technologies.",
        "Build a stronger public GitHub portfolio with multiple polished projects."
    ]);
    result.feedback = (result.feedback || []).filter(x => !stale.has(x));
    result.feedback.push(...(analysis.feedback || []).slice(0, 5));
    return result;
}

window.analyzeGitHubProfile = analyzeGitHubProfileV4;
window.applyGitHubAnalysisToATSResult = applyGitHubAnalysisToATSResultV4;
console.log("GO RESUME GitHub Analyzer V5 loaded successfully.");
