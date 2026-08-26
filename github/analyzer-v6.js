// GO RESUME — LIVE GITHUB ANALYZER V9
// Public evidence scoring with bounded deep verification.
// Keeps the 15-point scoring model while avoiding expected README 404 requests.

const GITHUB_API_V8 = "https://api.github.com";
const GITHUB_TIMEOUT_V8 = 4500;
const GITHUB_ENRICH_LIMIT_V8 = 3;

function githubUsernameV8(value) {
    const text = String(value || "").trim();
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i);
    const username = match ? match[1].replace(/\.git$/i, "").trim() : text;
    return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(username) ? username : "";
}

async function githubFetchV8(path, timeout = GITHUB_TIMEOUT_V8) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(`${GITHUB_API_V8}${path}`, {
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

function normalizeV8(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9+#.]+/g, " ").replace(/^nodejs$/, "node js").replace(/^javascript$/, "javascript");
}

function tokensV8(value) {
    const stop = new Set(["project","platform","system","application","app","website","web","using","based","powered","the","and","for","with","from","into","this","ai","live","demo","github"]);
    return String(value || "").toLowerCase().split(/[^a-z0-9+#.]+/).map(normalizeV8).filter(t => t.length >= 3 && !stop.has(t));
}

function daysV8(value) {
    const t = new Date(value || 0).getTime();
    return Number.isFinite(t) && t > 0 ? Math.max(0, (Date.now() - t) / 86400000) : Infinity;
}

function skillAliasesV8(skill) {
    const s = normalizeV8(skill);
    const aliases = new Set([s]);
    const groups = {
        javascript: ["js","node js","nodejs","react","reactjs","react js","nextjs","next js"],
        python: ["fastapi","django","flask"],
        html: ["html5"],
        css: ["css3","tailwind","tailwindcss"],
        "c++": ["cpp"],
        sql: ["mysql","postgresql","mongodb"],
        tensorflow: ["keras"],
        opencv: ["cv2"]
    };
    Object.entries(groups).forEach(([base, values]) => {
        const normalized = values.map(normalizeV8);
        if (s === base || normalized.includes(s)) {
            aliases.add(base);
            normalized.forEach(v => aliases.add(v));
        }
    });
    return aliases;
}

function resumeSkillsV8(resume) {
    const raw = resume?.skills;
    if (Array.isArray(raw)) return raw.flatMap(v => typeof v === "string" ? [v] : Object.values(v || {})).flat().map(normalizeV8).filter(Boolean);
    if (typeof raw === "string") return raw.split(/[,;|•\n]+/).map(normalizeV8).filter(Boolean);
    if (raw && typeof raw === "object") return Object.values(raw).flatMap(v => Array.isArray(v) ? v : [v]).map(normalizeV8).filter(Boolean);
    return [];
}

function projectTechV8(project) {
    const raw = project?.technologies || project?.skills || project?.tech || [];
    if (Array.isArray(raw)) return raw.map(normalizeV8).filter(Boolean);
    return String(raw || "").split(/[,;|]+/).map(normalizeV8).filter(Boolean);
}

function repoTextV8(repo) {
    return [repo.name, repo.description, repo.language, ...(repo.topics || []), ...(repo.__languages || []), repo.__readmeText || ""].join(" ").toLowerCase();
}

function projectMatchV8(project, repo) {
    const title = String(project?.title || project?.name || "");
    const url = String(project?.github || project?.githubUrl || project?.repo || project?.repository || "").replace(/\/$/, "").toLowerCase();
    const repoUrl = String(repo?.html_url || "").replace(/\/$/, "").toLowerCase();
    if (url && url === repoUrl) return { confidence:100, reasons:["Exact GitHub repository URL is linked in the resume."] };
    const titleTokens = tokensV8(title);
    const name = String(repo?.name || "").toLowerCase();
    const text = repoTextV8(repo);
    const titleHits = titleTokens.filter(t => name.includes(t));
    const tech = projectTechV8(project);
    const techHits = tech.filter(t => text.includes(t));
    const descTokens = tokensV8(project?.description || project?.details || "").filter(t => t.length >= 5);
    const descHits = descTokens.filter(t => text.includes(t));
    let confidence = 0;
    const reasons = [];
    if (titleTokens.length) confidence += Math.round((titleHits.length / titleTokens.length) * 55);
    if (titleHits.length >= 2) confidence += 15;
    if (techHits.length) { confidence += Math.min(25, techHits.length * 6); reasons.push(`${techHits.length} resume technologies found in repository evidence.`); }
    if (descHits.length) { confidence += Math.min(20, descHits.length * 4); reasons.push(`${descHits.length} project-description keywords overlap.`); }
    if (repo.__hasReadme) confidence += 3;
    if (repo.description) confidence += 2;
    if (titleHits.length) reasons.unshift("Repository name overlaps with the resume project.");
    return { confidence:Math.min(100, confidence), reasons };
}

function rankReposV8(repos, projects) {
    return repos.filter(r => !r.fork).map(repo => {
        let priority = Number(repo.stargazers_count || 0) + (repo.description ? 5 : 0) + (repo.size > 50 ? 3 : 0);
        for (const project of projects || []) priority += projectMatchV8(project, repo).confidence / 5;
        return { repo, priority };
    }).sort((a,b) => b.priority - a.priority).slice(0, GITHUB_ENRICH_LIMIT_V8).map(x => x.repo);
}

function decodeGitHubContentV8(content) {
    try {
        return new TextDecoder("utf-8").decode(Uint8Array.from(atob(String(content || "").replace(/\n/g, "")), c => c.charCodeAt(0))).slice(0, 12000);
    } catch (_) { return ""; }
}

// First inspect repository contents. Only request a README when one actually exists,
// preventing the browser from emitting expected /readme 404 errors for repositories without it.
async function enrichReposV8(username, repos, projects) {
    const selected = rankReposV8(repos, projects);
    await Promise.all(selected.map(async repo => {
        const base = `/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}`;
        const [contentsResult, languagesResult] = await Promise.allSettled([
            githubFetchV8(`${base}/contents`, 2500),
            githubFetchV8(`${base}/languages`, 2500)
        ]);
        repo.__hasReadme = false;
        repo.__readmeText = "";
        repo.__languages = languagesResult.status === "fulfilled" && languagesResult.value && typeof languagesResult.value === "object" ? Object.keys(languagesResult.value) : [];
        if (contentsResult.status !== "fulfilled" || !Array.isArray(contentsResult.value)) return;
        const readme = contentsResult.value.find(item => item && item.type === "file" && /^readme(?:\.[^/]+)?$/i.test(String(item.name || "")));
        if (!readme) return;
        repo.__hasReadme = true;
        if (readme.content) {
            repo.__readmeText = decodeGitHubContentV8(readme.content);
            return;
        }
        if (!readme.path) return;
        try {
            const readmeData = await githubFetchV8(`${base}/contents/${readme.path.split("/").map(encodeURIComponent).join("/")}`, 2500);
            repo.__readmeText = decodeGitHubContentV8(readmeData?.content);
        } catch (_) {
            repo.__readmeText = "";
        }
    }));
    return selected;
}

function matchProjectsV8(projects, repos) {
    const candidates = [];
    (Array.isArray(projects) ? projects : []).forEach((project, projectIndex) => {
        repos.filter(r => !r.fork).forEach(repo => {
            const match = projectMatchV8(project, repo);
            if (match.confidence >= 50) candidates.push({ project, projectIndex, repo, ...match });
        });
    });
    candidates.sort((a,b) => b.confidence - a.confidence);
    const usedProjects = new Set(), usedRepos = new Set(), matches = [];
    for (const item of candidates) {
        if (usedProjects.has(item.projectIndex) || usedRepos.has(item.repo.id)) continue;
        usedProjects.add(item.projectIndex); usedRepos.add(item.repo.id);
        matches.push({ projectTitle:String(item.project.title || item.project.name || "Project"), repository:item.repo.name, repositoryUrl:item.repo.html_url, confidence:item.confidence, reasons:item.reasons });
    }
    return matches;
}

function scoreGitHubV8(profile, repos, resume) {
    const originals = repos.filter(r => !r.fork);
    const feedback = [], strengths = [];
    let score = 0;
    const profileFields = [profile.name, profile.bio, profile.blog, profile.location].filter(Boolean).length;
    if (profileFields >= 3) { score += 2; strengths.push("GitHub profile is well populated."); }
    else if (profileFields >= 1) score += 1;
    else feedback.push("Add a professional GitHub bio and portfolio information.");
    const publicRepos = Number(profile.public_repos || repos.length || 0);
    if (publicRepos >= 8 && originals.length >= 5) { score += 2; strengths.push("GitHub has a substantial public repository portfolio."); }
    else if (publicRepos >= 3 && originals.length >= 2) score += 1;
    else feedback.push("Build a stronger public portfolio with more polished original repositories.");
    const recent = originals.filter(r => daysV8(r.pushed_at || r.updated_at) <= 180).length;
    if (recent >= 3) { score += 2; strengths.push("GitHub shows recent repository activity."); }
    else if (recent >= 1) score += 1;
    else feedback.push("Maintain and update your strongest GitHub projects more regularly.");
    const stars = originals.reduce((sum,r) => sum + Number(r.stargazers_count || 0), 0);
    const meaningful = originals.filter(r => r.description || Number(r.size || 0) > 50 || Number(r.stargazers_count || 0) > 0).length;
    if (stars >= 10 || meaningful >= 5) { score += 2; strengths.push("GitHub contains a meaningful set of original projects."); }
    else if (meaningful >= 2) score += 1;
    else feedback.push("Prioritize a few substantial original projects over many small repositories.");
    const githubTech = new Set();
    repos.forEach(r => [r.language, ...(r.__languages || []), ...(r.topics || [])].filter(Boolean).forEach(v => skillAliasesV8(v).forEach(a => githubTech.add(a))));
    const skills = [...new Set(resumeSkillsV8(resume))];
    const matchingSkills = skills.filter(skill => [...skillAliasesV8(skill)].some(alias => githubTech.has(alias))).length;
    if (skills.length && matchingSkills / skills.length >= 0.2) { score += 2; strengths.push("Public repositories verify several resume technologies."); }
    else if (matchingSkills) score += 1;
    else feedback.push("Show more key resume technologies in public GitHub repositories.");
    const projectMatches = matchProjectsV8(resume?.projects || [], originals);
    if (projectMatches.length >= 3) { score += 3; strengths.push("Multiple resume projects have strong GitHub evidence."); }
    else if (projectMatches.length >= 2) { score += 2; strengths.push("Several resume projects have identifiable GitHub evidence."); }
    else if (projectMatches.length === 1) score += 1;
    else if ((resume?.projects || []).length) feedback.push("No resume project could be confidently matched to a public repository.");
    return { available:true, verified:true, score:Math.min(15, score), maxScore:15, feedback:[...new Set(feedback)], strengths:[...new Set(strengths)], projectMatches, metrics:{ username:profile.login, publicRepos, originalRepos:originals.length, followers:Number(profile.followers || 0), totalStars:stars, recentRepos:recent, readmeCoverage:null, inspectedRepositories:originals.filter(r => r.__hasReadme !== undefined).length, matchingResumeSkills:matchingSkills, matchedResumeProjects:projectMatches.length, languages:[...githubTech] } };
}

window.analyzeGitHubProfile = async function(githubValue, resume) {
    const username = githubUsernameV8(githubValue);
    if (!username) return { available:false, verified:false, score:0, maxScore:15, feedback:["No valid GitHub username was found in the resume."], strengths:[], metrics:{}, projectMatches:[] };
    try {
        const [profile, repos] = await Promise.all([
            githubFetchV8(`/users/${encodeURIComponent(username)}`),
            githubFetchV8(`/users/${encodeURIComponent(username)}/repos?type=owner&per_page=100&sort=updated`)
        ]);
        const list = Array.isArray(repos) ? repos : [];
        await enrichReposV8(username, list, resume?.projects || []);
        const analysis = scoreGitHubV8(profile, list, resume || {});
        console.log("GO RESUME GitHub V9 analysis:", analysis);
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

console.log("GO RESUME GitHub Analyzer V9 loaded successfully.");