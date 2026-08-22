// GO RESUME — LIVE GITHUB ANALYZER V7
// Fast public-profile analysis: two bounded API requests only.

const GITHUB_API_V7 = "https://api.github.com";
const GITHUB_TIMEOUT_V7 = 4000;

function githubUsernameV7(value) {
    const text = String(value || "").trim();
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i);
    const username = match ? match[1].replace(/\.git$/i, "").trim() : text;
    return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(username) ? username : "";
}

async function githubFetchV7(path) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GITHUB_TIMEOUT_V7);
    try {
        const response = await fetch(`${GITHUB_API_V7}${path}`, {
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

function normalizeV7(value) { return String(value || "").toLowerCase().replace(/[^a-z0-9+#.]+/g, "").replace(/\.js$/i, "js"); }
function tokensV7(value) {
    const stop = new Set(["project","platform","system","application","app","website","web","using","based","powered","the","and","for","with","from","into","this","ai"]);
    return String(value || "").toLowerCase().split(/[^a-z0-9+#.]+/).filter(t => t.length >= 3 && !stop.has(t));
}
function daysV7(value) { const t = new Date(value || 0).getTime(); return Number.isFinite(t) && t > 0 ? Math.max(0, (Date.now() - t) / 86400000) : Infinity; }

function matchProjectsV7(projects, repos) {
    const matches = [], used = new Set();
    for (const project of Array.isArray(projects) ? projects : []) {
        const title = String(project?.title || project?.name || "Project");
        const projectUrl = String(project?.github || project?.githubUrl || project?.repo || project?.repository || "").replace(/\/$/, "").toLowerCase();
        const titleTokens = tokensV7(title);
        let best = null;
        for (const repo of repos) {
            if (repo.fork || used.has(repo.id)) continue;
            const repoUrl = String(repo.html_url || "").replace(/\/$/, "").toLowerCase();
            const name = String(repo.name || "").toLowerCase();
            let confidence = 0, reasons = [];
            if (projectUrl && projectUrl === repoUrl) { confidence = 100; reasons = ["Exact GitHub repository URL is linked in the resume."]; }
            else {
                const hits = titleTokens.filter(token => name.includes(token));
                if (titleTokens.length) confidence += Math.round((hits.length / titleTokens.length) * 70);
                if (hits.length >= 2) confidence += 15;
                const tech = Array.isArray(project?.technologies) ? project.technologies.join(" ").toLowerCase() : "";
                if (tech && repo.language && tech.includes(String(repo.language).toLowerCase())) confidence += 10;
                if (confidence >= 55) reasons = ["Repository name and resume project details strongly overlap."];
            }
            if (!best || confidence > best.confidence) best = { repo, confidence: Math.min(100, confidence), reasons };
        }
        if (best && best.confidence >= 55) {
            used.add(best.repo.id);
            matches.push({ projectTitle: title, repository: best.repo.name, repositoryUrl: best.repo.html_url, confidence: best.confidence, reasons: best.reasons });
        }
    }
    return matches.sort((a,b) => b.confidence - a.confidence);
}

function scoreGitHubV7(profile, repos, resume) {
    const originals = repos.filter(r => !r.fork), feedback = [], strengths = [];
    let score = 0;
    const profileFields = [profile.name, profile.bio, profile.blog, profile.location].filter(Boolean).length;
    if (profileFields >= 3) { score += 2; strengths.push("GitHub profile is well populated."); } else if (profileFields >= 1) score += 1; else feedback.push("Add a professional GitHub bio and portfolio information.");
    const publicRepos = Number(profile.public_repos || repos.length || 0);
    if (publicRepos >= 8 && originals.length >= 5) { score += 2; strengths.push("GitHub has a substantial public repository portfolio."); } else if (publicRepos >= 3 && originals.length >= 2) score += 1; else feedback.push("Build a stronger public portfolio with more polished original repositories.");
    const recent = repos.filter(r => daysV7(r.pushed_at) <= 180).length;
    if (recent >= 3) { score += 2; strengths.push("GitHub shows recent repository activity."); } else if (recent >= 1) score += 1; else feedback.push("Maintain and update your strongest GitHub projects more regularly.");
    const stars = originals.reduce((sum,r) => sum + Number(r.stargazers_count || 0), 0);
    const meaningful = originals.filter(r => r.description || Number(r.size || 0) > 50 || Number(r.stargazers_count || 0) > 0).length;
    if (stars >= 10 || meaningful >= 5) { score += 2; strengths.push("GitHub contains a meaningful set of original projects."); } else if (meaningful >= 2) score += 1; else feedback.push("Prioritize a few substantial original projects over many small repositories.");
    const languages = new Set(repos.map(r => normalizeV7(r.language)).filter(Boolean));
    const skills = (resume?.skills || []).map(normalizeV7).filter(Boolean);
    const matchingSkills = skills.filter(s => languages.has(s)).length;
    if (skills.length && matchingSkills / skills.length >= 0.2) { score += 2; strengths.push("Public repositories verify several resume technologies."); } else if (matchingSkills) score += 1; else feedback.push("Show more key resume technologies in public GitHub repositories.");
    const projectMatches = matchProjectsV7(resume?.projects || [], originals);
    if (projectMatches.length >= 3) { score += 3; strengths.push("Multiple resume projects have strong GitHub evidence."); } else if (projectMatches.length >= 2) { score += 2; strengths.push("Several resume projects have identifiable GitHub evidence."); } else if (projectMatches.length === 1) score += 1; else if ((resume?.projects || []).length) feedback.push("No resume project could be confidently matched to a public repository.");
    return { available:true, verified:true, score:Math.min(15,score), maxScore:15, feedback:[...new Set(feedback)], strengths:[...new Set(strengths)], projectMatches, metrics:{ username:profile.login, publicRepos, originalRepos:originals.length, followers:Number(profile.followers||0), totalStars:stars, recentRepos:recent, readmeCoverage:null, inspectedRepositories:0, matchingResumeSkills:matchingSkills, matchedResumeProjects:projectMatches.length, languages:[...languages] } };
}

window.analyzeGitHubProfile = async function(githubValue, resume) {
    const username = githubUsernameV7(githubValue);
    if (!username) return { available:false, verified:false, score:0, maxScore:15, feedback:["No valid GitHub username was found in the resume."], strengths:[], metrics:{}, projectMatches:[] };
    try {
        const [profile, repos] = await Promise.all([
            githubFetchV7(`/users/${encodeURIComponent(username)}`),
            githubFetchV7(`/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`)
        ]);
        return scoreGitHubV7(profile, Array.isArray(repos) ? repos : [], resume || {});
    } catch (error) {
        return { available:false, verified:false, score:0, maxScore:15, feedback:[error.message || "GitHub verification was unavailable."], strengths:[], metrics:{ username }, projectMatches:[] };
    }
};

window.applyGitHubAnalysisToATSResult = function(result, githubAnalysis) {
    const finalResult = result || {};
    finalResult.githubAnalysis = githubAnalysis;
    return finalResult;
};

console.log("GO RESUME GitHub Analyzer V7 loaded successfully.");