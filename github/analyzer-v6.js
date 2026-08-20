// ============================================
// LIVE GITHUB ANALYZER V6
// ============================================
// Public GitHub REST API only.
// GitHub evidence affects Career Profile only.
// Resume ATS scoring remains independent.
// ============================================

const GITHUB_API_V6 = "https://api.github.com";
const GITHUB_CACHE_V6 = "resumeAnalyzer.github.v6.";

function githubUsernameV6(value) {
    const text = String(value || "").trim();
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i);
    if (match) return match[1].replace(/\.git$/i, "").trim();
    return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(text) ? text : "";
}

async function githubGetV6(path) {
    const response = await fetch(`${GITHUB_API_V6}${path}`, {
        headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        }
    });

    if (response.status === 403 || response.status === 429) {
        const error = new Error("GitHub API rate limit reached. Live verification is temporarily unavailable.");
        error.code = "RATE_LIMIT";
        throw error;
    }

    if (!response.ok) {
        const error = new Error(`GitHub API request failed (${response.status}).`);
        error.code = `HTTP_${response.status}`;
        throw error;
    }

    return response.json();
}

async function githubOptionalV6(path) {
    try { return await githubGetV6(path); }
    catch (_) { return null; }
}

function normalizeV6(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9+#.]+/g, "")
        .replace(/\.js$/i, "js");
}

function tokensV6(value) {
    const stop = new Set([
        "project", "platform", "system", "application", "app", "website",
        "web", "using", "based", "powered", "the", "and", "for", "with",
        "from", "into", "this", "ai", "content", "creation", "support"
    ]);

    return String(value || "")
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .filter(token => token.length >= 3 && !stop.has(token));
}

function projectTitlePartsV6(project) {
    const title = tokensV6(project && (project.title || project.name));
    return { tokens: title, primary: title[0] || "" };
}

function urlV6(value) {
    return String(value || "").trim().replace(/\/$/, "").toLowerCase();
}

function titleRatioV6(project, repo) {
    const { tokens } = projectTitlePartsV6(project);
    if (!tokens.length) return 0;
    const repoName = String(repo.name || "").toLowerCase();
    return tokens.filter(token => repoName.includes(token)).length / tokens.length;
}

function technologyHitsV6(project, repo) {
    const text = [
        repo.name, repo.description, repo.language,
        ...(repo.topics || []), ...(repo.__languages || []),
        repo.__readmeText || ""
    ].join(" ").toLowerCase();

    const compact = text.replace(/[^a-z0-9+#.]/g, "");

    return (project.technologies || [])
        .map(normalizeV6)
        .filter(Boolean)
        .filter(technology => compact.includes(technology));
}

function candidatePriorityV6(project, repo) {
    const { tokens, primary } = projectTitlePartsV6(project);
    const repoName = String(repo.name || "").toLowerCase();
    const ratio = titleRatioV6(project, repo);
    const tech = technologyHitsV6(project, repo).length;

    let score = ratio * 60 + tech * 15;
    if (primary && repoName === primary) score += 100;
    if (primary && repoName.includes(primary)) score += 35;
    if (tokens.length >= 2 && tokens.slice(0, 2).every(token => repoName.includes(token))) score += 45;
    return score;
}

function matchProjectV6(project, repo) {
    const exact = urlV6(project.github) && urlV6(project.github) === urlV6(repo.html_url);
    if (exact) return { matched: true, confidence: 100, reasons: ["Exact GitHub repository URL is linked in the resume."] };

    const ratio = titleRatioV6(project, repo);
    const techHits = technologyHitsV6(project, repo);
    const repoText = [repo.name, repo.description, ...(repo.topics || []), ...(repo.__languages || []), repo.__readmeText || ""].join(" ").toLowerCase();
    const descHits = tokensV6(project.description).filter(token => token.length >= 5).filter(token => repoText.includes(token));
    const { primary } = projectTitlePartsV6(project);
    const repoName = String(repo.name || "").toLowerCase();

    let confidence = 0;
    const reasons = [];

    if (primary && repoName === primary) {
        confidence += 75;
        reasons.push("Repository name exactly matches the project's primary title.");
    } else if (primary && repoName.includes(primary)) {
        confidence += 55;
        reasons.push("Repository name contains the project's primary title.");
    } else if (ratio >= 0.75) {
        confidence += 55;
        reasons.push("Repository name strongly matches the project title.");
    } else if (ratio >= 0.5) {
        confidence += 40;
        reasons.push("Repository name substantially matches the project title.");
    } else if (ratio > 0) {
        confidence += Math.round(ratio * 20);
        reasons.push("Some project-title keywords match the repository.");
    }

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

    const meaningful =
        (primary && repoName.includes(primary)) ||
        ratio >= 0.5 ||
        techHits.length >= 2 ||
        descHits.length >= 3;

    return {
        matched: Boolean(meaningful && confidence >= 55),
        confidence: Math.min(100, confidence),
        reasons
    };
}

function matchProjectsV6(projects, repos) {
    const candidates = [];

    (projects || []).forEach((project, projectIndex) => {
        repos.filter(repo => !repo.fork).forEach(repo => {
            const result = matchProjectV6(project, repo);
            if (result.matched) candidates.push({ project, projectIndex, repo, result });
        });
    });

    candidates.sort((a, b) => b.result.confidence - a.result.confidence);

    const usedProjects = new Set();
    const usedRepos = new Set();
    const matches = [];

    for (const item of candidates) {
        const repoKey = String(item.repo.id || item.repo.full_name || item.repo.name);
        if (usedProjects.has(item.projectIndex) || usedRepos.has(repoKey)) continue;
        usedProjects.add(item.projectIndex);
        usedRepos.add(repoKey);
        matches.push({
            projectTitle: item.project.title || item.project.name || "Project",
            repository: item.repo.name,
            repositoryUrl: item.repo.html_url,
            confidence: item.result.confidence,
            reasons: item.result.reasons
        });
    }

    return matches.sort((a, b) => b.confidence - a.confidence);
}

function decodeBase64V6(value) {
    try {
        const binary = atob(String(value || "").replace(/\n/g, ""));
        const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
        return new TextDecoder("utf-8").decode(bytes);
    } catch (_) {
        return "";
    }
}

function readmeEntryV6(entries) {
    return (Array.isArray(entries) ? entries : []).find(entry =>
        entry && entry.type === "file" && /^readme(?:\.[^/]+)?$/i.test(String(entry.name || ""))
    ) || null;
}

function repoOwnerV6(repo, fallbackUsername) {
    return String(
        repo && repo.owner && repo.owner.login ||
        repo && String(repo.full_name || "").split("/")[0] ||
        fallbackUsername || ""
    ).trim();
}

async function enrichV6(username, repos, projects) {
    const originals = repos.filter(repo => !repo.fork);
    const selected = new Map();

    // Inspect the best title candidates for every resume project first.
    for (const project of projects || []) {
        [...originals]
            .sort((a, b) => candidatePriorityV6(project, b) - candidatePriorityV6(project, a))
            .slice(0, 2)
            .forEach(repo => selected.set(repo.id || repo.full_name || repo.name, repo));
    }

    // Add two strong repositories without allowing API usage to explode.
    [...originals]
        .sort((a, b) => {
            const aScore = Number(a.stargazers_count || 0) * 5 + Number(a.size || 0) / 1000;
            const bScore = Number(b.stargazers_count || 0) * 5 + Number(b.size || 0) / 1000;
            return bScore - aScore;
        })
        .slice(0, 2)
        .forEach(repo => selected.set(repo.id || repo.full_name || repo.name, repo));

    for (const repo of [...selected.values()].slice(0, 6)) {
        const owner = repoOwnerV6(repo, username);
        const repoName = String(repo.name || "").trim();

        repo.__hasReadme = false;
        repo.__readmeText = "";
        repo.__languages = [];

        if (!owner || !repoName) continue;

        // List the repository root first. A repository without a README is normal,
        // so this avoids intentionally requesting /readme and generating a 404.
        const contents = await githubOptionalV6(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents`);
        const readmeEntry = readmeEntryV6(contents);

        if (readmeEntry && readmeEntry.path) {
            const readme = await githubOptionalV6(
                `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents/${readmeEntry.path.split("/").map(encodeURIComponent).join("/")}`
            );
            repo.__hasReadme = Boolean(readme && readme.content);
            repo.__readmeText = repo.__hasReadme ? decodeBase64V6(readme.content) : "";
        }

        const languages = await githubOptionalV6(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/languages`);
        repo.__languages = languages && typeof languages === "object" ? Object.keys(languages) : [];
    }

    return repos;
}

function daysV6(value) {
    if (!value) return Infinity;
    const timestamp = new Date(value).getTime();
    return Number.isNaN(timestamp) ? Infinity : Math.max(0, (Date.now() - timestamp) / 86400000);
}

function scoreGitHubV6(profile, repos, resume) {
    let score = 0;
    const feedback = [];
    const strengths = [];
    const originals = repos.filter(repo => !repo.fork);

    const profileFields = [profile.name, profile.bio, profile.blog, profile.location].filter(Boolean).length;
    if (profileFields >= 3) { score += 2; strengths.push("GitHub profile is well populated."); }
    else if (profileFields >= 1) score += 1;
    else feedback.push("Add a professional GitHub bio and portfolio information.");

    const publicRepos = Number(profile.public_repos || repos.length || 0);
    if (publicRepos >= 8 && originals.length >= 5) { score += 2; strengths.push("GitHub has a substantial public repository portfolio."); }
    else if (publicRepos >= 3 && originals.length >= 2) score += 1;
    else feedback.push("Build a stronger public portfolio with more polished original repositories.");

    const recent = repos.filter(repo => daysV6(repo.pushed_at) <= 180).length;
    if (recent >= 3) { score += 2; strengths.push("GitHub shows recent repository activity."); }
    else if (recent >= 1) score += 1;
    else feedback.push("Maintain and update your strongest GitHub projects more regularly.");

    const stars = originals.reduce((sum, repo) => sum + Number(repo.stargazers_count || 0), 0);
    const meaningful = originals.filter(repo => repo.description || Number(repo.size || 0) > 50 || Number(repo.stargazers_count || 0) > 0).length;
    if (stars >= 10 || meaningful >= 5) { score += 2; strengths.push("GitHub contains a meaningful set of original projects."); }
    else if (meaningful >= 2) score += 1;
    else feedback.push("Prioritize a few substantial original projects over many small repositories.");

    const inspected = originals.filter(repo => repo.__hasReadme !== undefined);
    const readmes = inspected.filter(repo => repo.__hasReadme).length;
    const readmeRatio = inspected.length ? readmes / inspected.length : 0;
    if (readmeRatio >= 0.8) { score += 2; strengths.push("Strong README coverage across inspected project repositories."); }
    else if (readmeRatio >= 0.4) feedback.push("Add clear README files to your most important repositories.");
    else if (inspected.length) feedback.push("Improve repository documentation with README files and project details.");

    const resumeSkills = new Set((resume.skills || []).map(normalizeV6).filter(Boolean));
    const githubTech = new Set();
    repos.forEach(repo => {
        if (repo.language) githubTech.add(normalizeV6(repo.language));
        (repo.__languages || []).forEach(language => githubTech.add(normalizeV6(language)));
        (repo.topics || []).forEach(topic => githubTech.add(normalizeV6(topic)));
    });

    let matchingSkills = 0;
    resumeSkills.forEach(skill => { if (githubTech.has(skill)) matchingSkills++; });
    if (resumeSkills.size && matchingSkills / resumeSkills.size >= 0.2) { score += 2; strengths.push("Public repositories verify several resume technologies."); }
    else if (matchingSkills) { score += 1; feedback.push("Show more of your resume's key technologies in public GitHub projects."); }
    else feedback.push("Public GitHub repositories do not strongly verify the technologies listed on the resume.");

    const projectMatches = matchProjectsV6(resume.projects || [], originals);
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
            inspectedRepositories: inspected.length,
            matchingResumeSkills: matchingSkills,
            matchedResumeProjects: projectMatches.length,
            languages: [...githubTech]
        }
    };
}

async function analyzeGitHubProfileV6(githubUrl, resume = {}) {
    const username = githubUsernameV6(githubUrl);
    if (!username) {
        return { available: false, score: null, maxScore: 15, feedback: ["A valid GitHub profile URL was not found in the resume."], strengths: [], metrics: {}, projectMatches: [] };
    }

    const cacheKey = `${GITHUB_CACHE_V6}${username}`;
    try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && parsed.savedAt && Date.now() - parsed.savedAt < 30 * 60 * 1000) return parsed.analysis;
        }
    } catch (_) {}

    try {
        console.log("========== GITHUB ANALYSIS V6 ==========");
        console.log("GitHub Username:", username);
        const profile = await githubGetV6(`/users/${encodeURIComponent(username)}`);
        const repos = await githubGetV6(`/users/${encodeURIComponent(username)}/repos?type=owner&sort=updated&per_page=100`);
        const enriched = await enrichV6(username, repos, resume.projects || []);
        const analysis = { ...scoreGitHubV6(profile, enriched, resume), username, profile, repositories: enriched };
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), analysis })); } catch (_) {}
        console.log("GitHub Analysis V6:", analysis);
        console.log("GitHub Score:", analysis.score, "/ 15");
        console.log("Project Matches:", analysis.projectMatches);
        return analysis;
    } catch (error) {
        console.warn("GitHub analysis could not be completed:", error);
        return { available: false, username, score: null, maxScore: 15, feedback: [error.message], strengths: [], metrics: {}, projectMatches: [], errorCode: error.code || "UNKNOWN" };
    }
}

function applyGitHubAnalysisToATSResultV6(result, analysis) {
    if (!result || !analysis) return result;
    result.githubAnalysis = analysis;

    if (!analysis.available || analysis.score === null || analysis.score === undefined) {
        result.githubVerificationAvailable = false;
        return result;
    }

    const githubScore = Math.max(0, Math.min(15, Number(analysis.score || 0)));
    result.githubVerificationAvailable = true;
    result.githubScore = githubScore;

    // GitHub NEVER changes ATS Resume Score or ATS section scores.
    const careerSections = { ...(result.careerSections || {}), github: githubScore };
    const careerTotal = Object.values(careerSections).reduce((sum, value) => sum + (Number(value) || 0), 0);

    result.careerSections = careerSections;
    result.careerProfileScore = Math.max(0, Math.min(100, Math.round(careerTotal)));
    result.careerScore = result.careerProfileScore;
    result.resumeScore = Number(result.resumeScore ?? result.total ?? 0);
    result.atsResumeScore = result.resumeScore;

    result.feedback = [
        ...(result.feedback || []),
        ...(analysis.feedback || []).slice(0, 5)
    ].filter((item, index, array) => array.indexOf(item) === index);

    return result;
}

window.analyzeGitHubProfile = analyzeGitHubProfileV6;
window.applyGitHubAnalysisToATSResult = applyGitHubAnalysisToATSResultV6;

console.log("GO RESUME GitHub Analyzer V6 loaded successfully.");