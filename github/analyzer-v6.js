// GO RESUME — LIVE GITHUB ANALYZER V10
// Public GitHub verification with bounded repository evidence.
// Intentionally avoids repository /contents and /readme requests so empty repositories
// do not generate expected 404 errors in the browser console.

const GITHUB_API_V10 = "https://api.github.com";
const GITHUB_TIMEOUT_V10 = 4500;
const GITHUB_ENRICH_LIMIT_V10 = 3;

function githubUsernameV10(value) {
    const text = String(value || "").trim();
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i);
    const username = match ? match[1].replace(/\.git$/i, "").trim() : text;
    return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(username) ? username : "";
}

async function githubFetchV10(path, timeout = GITHUB_TIMEOUT_V10) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(`${GITHUB_API_V10}${path}`, {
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

function normalizeV10(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9+#.]+/g, " ").trim();
}

function tokensV10(value) {
    const stop = new Set(["project","platform","system","application","app","website","web","using","based","powered","the","and","for","with","from","into","this","ai","live","demo","github"]);
    return String(value || "").toLowerCase().split(/[^a-z0-9+#.]+/).map(normalizeV10).filter(t => t.length >= 3 && !stop.has(t));
}

function daysV10(value) {
    const t = new Date(value || 0).getTime();
    return Number.isFinite(t) && t > 0 ? Math.max(0, (Date.now() - t) / 86400000) : Infinity;
}

function aliasesV10(skill) {
    const s = normalizeV10(skill);
    const out = new Set([s]);
    const groups = {
        javascript:["js","node js","nodejs","react","reactjs","react js","nextjs","next js"],
        python:["fastapi","django","flask"], html:["html5"], css:["css3","tailwind","tailwindcss"],
        "c++":["cpp"], sql:["mysql","postgresql","mongodb"], tensorflow:["keras"], opencv:["cv2"]
    };
    Object.entries(groups).forEach(([base, values]) => {
        const all = [base, ...values].map(normalizeV10);
        if (all.includes(s)) all.forEach(x => out.add(x));
    });
    return out;
}

function resumeSkillsV10(resume) {
    const raw = resume?.skills;
    if (Array.isArray(raw)) return raw.flatMap(v => typeof v === "string" ? [v] : Object.values(v || {})).flat().map(normalizeV10).filter(Boolean);
    if (typeof raw === "string") return raw.split(/[,;|•\n]+/).map(normalizeV10).filter(Boolean);
    if (raw && typeof raw === "object") return Object.values(raw).flatMap(v => Array.isArray(v) ? v : [v]).map(normalizeV10).filter(Boolean);
    return [];
}

function projectTechV10(project) {
    const raw = project?.technologies || project?.skills || project?.tech || [];
    return Array.isArray(raw) ? raw.map(normalizeV10).filter(Boolean) : String(raw || "").split(/[,;|]+/).map(normalizeV10).filter(Boolean);
}

function repoTextV10(repo) {
    return [repo.name, repo.description, repo.language, ...(repo.topics || []), ...(repo.__languages || [])].join(" ").toLowerCase();
}

function projectMatchV10(project, repo) {
    const title = String(project?.title || project?.name || "");
    const url = String(project?.github || project?.githubUrl || project?.repo || project?.repository || "").replace(/\/$/, "").toLowerCase();
    const repoUrl = String(repo?.html_url || "").replace(/\/$/, "").toLowerCase();
    if (url && url === repoUrl) return { confidence:100, reasons:["Exact GitHub repository URL is linked in the resume."] };
    const titleTokens = tokensV10(title), name = String(repo?.name || "").toLowerCase(), text = repoTextV10(repo);
    const titleHits = titleTokens.filter(t => name.includes(t));
    const techHits = projectTechV10(project).filter(t => text.includes(t));
    const descHits = tokensV10(project?.description || project?.details || "").filter(t => t.length >= 5 && text.includes(t));
    let confidence = titleTokens.length ? Math.round((titleHits.length / titleTokens.length) * 55) : 0;
    if (titleHits.length >= 2) confidence += 15;
    if (techHits.length) confidence += Math.min(25, techHits.length * 6);
    if (descHits.length) confidence += Math.min(20, descHits.length * 4);
    if (repo.description) confidence += 2;
    const reasons = [];
    if (titleHits.length) reasons.push("Repository name overlaps with the resume project.");
    if (techHits.length) reasons.push(`${techHits.length} resume technologies found in repository evidence.`);
    if (descHits.length) reasons.push(`${descHits.length} project-description keywords overlap.`);
    return { confidence:Math.min(100, confidence), reasons };
}

function rankReposV10(repos, projects) {
    return repos.filter(r => !r.fork).map(repo => {
        let priority = Number(repo.stargazers_count || 0) + (repo.description ? 5 : 0) + (repo.size > 50 ? 3 : 0);
        for (const project of projects || []) priority += projectMatchV10(project, repo).confidence / 5;
        return { repo, priority };
    }).sort((a,b) => b.priority - a.priority).slice(0, GITHUB_ENRICH_LIMIT_V10).map(x => x.repo);
}

async function enrichReposV10(username, repos, projects) {
    const selected = rankReposV10(repos, projects);
    await Promise.all(selected.map(async repo => {
        repo.__languages = [];
        try {
            const data = await githubFetchV10(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/languages`, 2500);
            repo.__languages = data && typeof data === "object" ? Object.keys(data) : [];
        } catch (_) {
            // A single inaccessible or empty repository must never fail the full analysis.
        }
    }));
    return selected;
}

function matchProjectsV10(projects, repos) {
    const candidates = [];
    (Array.isArray(projects) ? projects : []).forEach((project, projectIndex) => repos.filter(r => !r.fork).forEach(repo => {
        const match = projectMatchV10(project, repo);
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

function scoreGitHubV10(profile, repos, resume) {
    const originals = repos.filter(r => !r.fork), feedback = [], strengths = [];
    let score = 0;
    const profileFields = [profile.name, profile.bio, profile.blog, profile.location].filter(Boolean).length;
    if (profileFields >= 3) { score += 2; strengths.push("GitHub profile is well populated."); } else if (profileFields >= 1) score += 1; else feedback.push("Add a professional GitHub bio and portfolio information.");
    const publicRepos = Number(profile.public_repos || repos.length || 0);
    if (publicRepos >= 8 && originals.length >= 5) { score += 2; strengths.push("GitHub has a substantial public repository portfolio."); } else if (publicRepos >= 3 && originals.length >= 2) score += 1; else feedback.push("Build a stronger public portfolio with more polished original repositories.");
    const recent = originals.filter(r => daysV10(r.pushed_at || r.updated_at) <= 180).length;
    if (recent >= 3) { score += 2; strengths.push("GitHub shows recent repository activity."); } else if (recent >= 1) score += 1; else feedback.push("Maintain and update your strongest GitHub projects more regularly.");
    const stars = originals.reduce((sum,r) => sum + Number(r.stargazers_count || 0), 0);
    const meaningful = originals.filter(r => r.description || Number(r.size || 0) > 50 || Number(r.stargazers_count || 0) > 0).length;
    if (stars >= 10 || meaningful >= 5) { score += 2; strengths.push("GitHub contains a meaningful set of original projects."); } else if (meaningful >= 2) score += 1; else feedback.push("Prioritize a few substantial original projects over many small repositories.");
    const githubTech = new Set();
    repos.forEach(r => [r.language, ...(r.__languages || []), ...(r.topics || [])].filter(Boolean).forEach(v => aliasesV10(v).forEach(a => githubTech.add(a))));
    const skills = [...new Set(resumeSkillsV10(resume))];
    const matchingSkills = skills.filter(skill => [...aliasesV10(skill)].some(alias => githubTech.has(alias))).length;
    if (skills.length && matchingSkills / skills.length >= 0.2) { score += 2; strengths.push("Public repositories verify several resume technologies."); } else if (matchingSkills) score += 1; else feedback.push("Show more key resume technologies in public GitHub repositories.");
    const projectMatches = matchProjectsV10(resume?.projects || [], originals);
    if (projectMatches.length >= 3) { score += 3; strengths.push("Multiple resume projects have strong GitHub evidence."); } else if (projectMatches.length >= 2) { score += 2; strengths.push("Several resume projects have identifiable GitHub evidence."); } else if (projectMatches.length === 1) score += 1; else if ((resume?.projects || []).length) feedback.push("No resume project could be confidently matched to a public repository.");
    return { available:true, verified:true, score:Math.min(15, score), maxScore:15, feedback:[...new Set(feedback)], strengths:[...new Set(strengths)], projectMatches, metrics:{ username:profile.login, publicRepos, originalRepos:originals.length, followers:Number(profile.followers || 0), totalStars:stars, recentRepos:recent, inspectedRepositories:repos.filter(r => r.__languages !== undefined).length, matchingResumeSkills:matchingSkills, matchedResumeProjects:projectMatches.length, languages:[...githubTech] } };
}

window.analyzeGitHubProfile = async function(githubValue, resume) {
    const username = githubUsernameV10(githubValue);
    if (!username) return { available:false, verified:false, score:0, maxScore:15, feedback:["No valid GitHub username was found in the resume."], strengths:[], metrics:{}, projectMatches:[] };
    try {
        const [profile, repos] = await Promise.all([
            githubFetchV10(`/users/${encodeURIComponent(username)}`),
            githubFetchV10(`/users/${encodeURIComponent(username)}/repos?type=owner&per_page=100&sort=updated`)
        ]);
        const list = Array.isArray(repos) ? repos : [];
        await enrichReposV10(username, list, resume?.projects || []);
        const analysis = scoreGitHubV10(profile, list, resume || {});
        console.log("GO RESUME GitHub V10 analysis:", analysis);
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

console.log("GO RESUME GitHub Analyzer V10 loaded successfully.");