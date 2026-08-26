// GO RESUME — LIVE GITHUB ANALYZER V11
// Public GitHub verification with bounded repository evidence and stronger resume-project matching.
// Intentionally avoids repository /contents and /readme requests so missing files never create expected 404 errors.

const GITHUB_API_V11 = "https://api.github.com";
const GITHUB_TIMEOUT_V11 = 4500;
const GITHUB_ENRICH_LIMIT_V11 = 4;

function githubUsernameV11(value) {
    const text = String(value || "").trim();
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i);
    const username = match ? match[1].replace(/\.git$/i, "").trim() : text;
    return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(username) ? username : "";
}

async function githubFetchV11(path, timeout = GITHUB_TIMEOUT_V11) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(`${GITHUB_API_V11}${path}`, {
            signal: controller.signal,
            headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
        });
        if (response.status === 403 || response.status === 429) throw new Error("GitHub API rate limit reached. Live verification was skipped for this run.");
        if (!response.ok) throw new Error(`GitHub API request failed (${response.status}).`);
        return await response.json();
    } catch (error) {
        if (error?.name === "AbortError") throw new Error("GitHub verification timed out and was skipped for this run.");
        throw error;
    } finally { clearTimeout(timer); }
}

function normalizeV11(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9+#.]+/g, " ").trim();
}

function compactV11(value) {
    return normalizeV11(value).replace(/\s+/g, "");
}

function tokensV11(value) {
    const stop = new Set(["project","platform","system","application","app","website","web","using","based","powered","the","and","for","with","from","into","this","ai","live","demo","github"]);
    return String(value || "").toLowerCase().split(/[^a-z0-9+#.]+/).map(normalizeV11).filter(t => t.length >= 3 && !stop.has(t));
}

function daysV11(value) {
    const t = new Date(value || 0).getTime();
    return Number.isFinite(t) && t > 0 ? Math.max(0, (Date.now() - t) / 86400000) : Infinity;
}

function aliasesV11(skill) {
    const s = normalizeV11(skill);
    const out = new Set([s]);
    const groups = {
        javascript:["js","node js","nodejs","react","reactjs","react js","nextjs","next js"],
        python:["fastapi","django","flask"], html:["html5"], css:["css3","tailwind","tailwindcss"],
        "c++":["cpp"], sql:["mysql","postgresql","mongodb"], tensorflow:["keras"], opencv:["cv2"]
    };
    Object.entries(groups).forEach(([base, values]) => {
        const all = [base, ...values].map(normalizeV11);
        if (all.includes(s)) all.forEach(x => out.add(x));
    });
    return out;
}

function resumeSkillsV11(resume) {
    const raw = resume?.skills;
    if (Array.isArray(raw)) return raw.flatMap(v => typeof v === "string" ? [v] : Object.values(v || {})).flat().map(normalizeV11).filter(Boolean);
    if (typeof raw === "string") return raw.split(/[,;|•\n]+/).map(normalizeV11).filter(Boolean);
    if (raw && typeof raw === "object") return Object.values(raw).flatMap(v => Array.isArray(v) ? v : [v]).map(normalizeV11).filter(Boolean);
    return [];
}

function projectTechV11(project) {
    const raw = project?.technologies || project?.skills || project?.tech || [];
    return Array.isArray(raw) ? raw.map(normalizeV11).filter(Boolean) : String(raw || "").split(/[,;|]+/).map(normalizeV11).filter(Boolean);
}

function repoTextV11(repo) {
    return [repo.name, repo.full_name, repo.description, repo.language, repo.homepage, ...(repo.topics || []), ...(repo.__languages || [])].join(" ").toLowerCase();
}

function exactProjectRepoEvidenceV11(project, repo) {
    const title = String(project?.title || project?.name || "");
    const repoName = String(repo?.name || "");
    const titleCompact = compactV11(title);
    const repoCompact = compactV11(repoName);
    if (!titleCompact || !repoCompact) return false;

    // Exact names or slug-style variants: "Zeno" ↔ "zeno-ai-platform".
    if (titleCompact === repoCompact || repoCompact.startsWith(titleCompact) || titleCompact.startsWith(repoCompact)) return true;

    const titleTokens = tokensV11(title);
    const repoTokens = new Set(tokensV11(repoName));
    const distinctive = titleTokens.filter(t => t.length >= 4);
    return distinctive.length > 0 && distinctive.some(t => repoTokens.has(t));
}

function projectMatchV11(project, repo) {
    const title = String(project?.title || project?.name || "");
    const url = String(project?.github || project?.githubUrl || project?.repo || project?.repository || "").replace(/\/$/, "").toLowerCase();
    const repoUrl = String(repo?.html_url || "").replace(/\/$/, "").toLowerCase();
    if (url && url === repoUrl) return { confidence:100, reasons:["Exact GitHub repository URL is linked in the resume."] };

    const titleTokens = tokensV11(title);
    const name = String(repo?.name || "").toLowerCase();
    const text = repoTextV11(repo);
    const titleHits = titleTokens.filter(t => name.includes(t));
    const techHits = projectTechV11(project).filter(t => text.includes(t));
    const descHits = tokensV11(project?.description || project?.details || "").filter(t => t.length >= 5 && text.includes(t));

    let confidence = titleTokens.length ? Math.round((titleHits.length / titleTokens.length) * 40) : 0;
    if (exactProjectRepoEvidenceV11(project, repo)) confidence += 45;
    if (titleHits.length >= 2) confidence += 12;
    if (techHits.length) confidence += Math.min(22, techHits.length * 5);
    if (descHits.length) confidence += Math.min(18, descHits.length * 3);
    if (repo.description) confidence += 2;

    const reasons = [];
    if (exactProjectRepoEvidenceV11(project, repo)) reasons.push("Project title has a strong exact or slug-style match with the repository name.");
    else if (titleHits.length) reasons.push("Repository name overlaps with the resume project.");
    if (techHits.length) reasons.push(`${techHits.length} resume technologies found in repository evidence.`);
    if (descHits.length) reasons.push(`${descHits.length} project-description keywords overlap.`);

    return { confidence:Math.min(100, confidence), reasons };
}

function rankReposV11(repos, projects) {
    return repos.filter(r => !r.fork).map(repo => {
        let priority = Number(repo.stargazers_count || 0) + (repo.description ? 5 : 0) + (repo.size > 50 ? 3 : 0);
        for (const project of projects || []) priority += projectMatchV11(project, repo).confidence / 4;
        return { repo, priority };
    }).sort((a,b) => b.priority - a.priority).slice(0, GITHUB_ENRICH_LIMIT_V11).map(x => x.repo);
}

async function enrichReposV11(username, repos, projects) {
    const selected = rankReposV11(repos, projects);
    await Promise.all(selected.map(async repo => {
        repo.__languages = [];
        try {
            const data = await githubFetchV11(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/languages`, 2500);
            repo.__languages = data && typeof data === "object" ? Object.keys(data) : [];
        } catch (_) {
            // A single inaccessible or empty repository must never fail the full analysis.
        }
    }));
    return selected;
}

function matchProjectsV11(projects, repos) {
    const candidates = [];
    (Array.isArray(projects) ? projects : []).forEach((project, projectIndex) => repos.filter(r => !r.fork).forEach(repo => {
        const match = projectMatchV11(project, repo);
        if (match.confidence >= 50) candidates.push({ project, projectIndex, repo, ...match });
    }));
    candidates.sort((a,b) => b.confidence - a.confidence);
    const usedProjects = new Set(), usedRepos = new Set(), matches = [];
    for (const item of candidates) {
        if (usedProjects.has(item.projectIndex) || usedRepos.has(item.repo.id)) continue;
        usedProjects.add(item.projectIndex); usedRepos.add(item.repo.id);
        matches.push({ projectTitle:String(item.project.title || item.project.name || "Project"), repository:item.repo.name, repositoryUrl:item.repo.html_url, confidence:item.confidence, reasons:item.reasons });
    }
    return matches;
}

function scoreGitHubV11(profile, repos, resume) {
    const originals = repos.filter(r => !r.fork), feedback = [], strengths = [];
    let score = 0;
    const profileFields = [profile.name, profile.bio, profile.blog, profile.location].filter(Boolean).length;
    if (profileFields >= 3) { score += 2; strengths.push("GitHub profile is well populated."); } else if (profileFields >= 1) score += 1; else feedback.push("Add a professional GitHub bio and portfolio information.");
    const publicRepos = Number(profile.public_repos || repos.length || 0);
    if (publicRepos >= 8 && originals.length >= 5) { score += 2; strengths.push("GitHub has a substantial public repository portfolio."); } else if (publicRepos >= 3 && originals.length >= 2) score += 1; else feedback.push("Build a stronger public portfolio with more polished original repositories.");
    const recent = originals.filter(r => daysV11(r.pushed_at || r.updated_at) <= 180).length;
    if (recent >= 3) { score += 2; strengths.push("GitHub shows recent repository activity."); } else if (recent >= 1) score += 1; else feedback.push("Maintain and update your strongest GitHub projects more regularly.");
    const stars = originals.reduce((sum,r) => sum + Number(r.stargazers_count || 0), 0);
    const meaningful = originals.filter(r => r.description || Number(r.size || 0) > 50 || Number(r.stargazers_count || 0) > 0).length;
    if (stars >= 10 || meaningful >= 5) { score += 2; strengths.push("GitHub contains a meaningful set of original projects."); } else if (meaningful >= 2) score += 1; else feedback.push("Prioritize a few substantial original projects over many small repositories.");
    const githubTech = new Set();
    repos.forEach(r => [r.language, ...(r.__languages || []), ...(r.topics || [])].filter(Boolean).forEach(v => aliasesV11(v).forEach(a => githubTech.add(a))));
    const skills = [...new Set(resumeSkillsV11(resume))];
    const matchingSkills = skills.filter(skill => [...aliasesV11(skill)].some(alias => githubTech.has(alias))).length;
    if (skills.length && matchingSkills / skills.length >= 0.2) { score += 2; strengths.push("Public repositories verify several resume technologies."); } else if (matchingSkills) score += 1; else feedback.push("Show more key resume technologies in public GitHub repositories.");
    const projectMatches = matchProjectsV11(resume?.projects || [], originals);
    if (projectMatches.length >= 3) { score += 3; strengths.push("Multiple resume projects have strong GitHub evidence."); } else if (projectMatches.length >= 2) { score += 2; strengths.push("Several resume projects have identifiable GitHub evidence."); } else if (projectMatches.length === 1) score += 1; else if ((resume?.projects || []).length) feedback.push("No resume project could be confidently matched to a public repository.");
    return { available:true, verified:true, score:Math.min(15, score), maxScore:15, feedback:[...new Set(feedback)], strengths:[...new Set(strengths)], projectMatches, metrics:{ username:profile.login, publicRepos, originalRepos:originals.length, followers:Number(profile.followers || 0), totalStars:stars, recentRepos:recent, inspectedRepositories:repos.filter(r => r.__languages !== undefined).length, matchingResumeSkills:matchingSkills, matchedResumeProjects:projectMatches.length, languages:[...githubTech] } };
}

window.analyzeGitHubProfile = async function(githubValue, resume) {
    const username = githubUsernameV11(githubValue);
    if (!username) return { available:false, verified:false, score:0, maxScore:15, feedback:["No valid GitHub username was found in the resume."], strengths:[], metrics:{}, projectMatches:[] };
    try {
        const [profile, repos] = await Promise.all([
            githubFetchV11(`/users/${encodeURIComponent(username)}`),
            githubFetchV11(`/users/${encodeURIComponent(username)}/repos?type=owner&per_page=100&sort=updated`)
        ]);
        const list = Array.isArray(repos) ? repos : [];
        await enrichReposV11(username, list, resume?.projects || []);
        const analysis = scoreGitHubV11(profile, list, resume || {});
        console.log("GO RESUME GitHub V11 analysis:", analysis);
        return analysis;
    } catch (error) {
        return { available:false, verified:false, score:0, maxScore:15, feedback:[error.message || "GitHub verification was unavailable."], strengths:[], metrics:{ username }, projectMatches:[] };
    }
};

window.applyGitHubAnalysisToATSResult = function(result, githubAnalysis) {
    const finalResult = result || {};
    finalResult.githubAnalysis = githubAnalysis;
    return finalResult;
};

console.log("GO RESUME GitHub Analyzer V11 loaded successfully.");