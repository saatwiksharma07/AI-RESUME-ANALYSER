// ============================================
// LIVE GITHUB PROFILE + PROJECT ANALYZER
// ============================================
// Uses public GitHub REST API only.
// No GitHub token is stored in the frontend.
//
// GitHub score: 15 points
// Project verification now compares each resume
// project against repository names, descriptions,
// topics, languages and README text.
// ============================================

const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_CACHE_PREFIX = "resumeAnalyzer.github.";

function extractGitHubUsername(value) {
    if (!value) return "";
    const text = String(value).trim();
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i);
    if (match) return match[1].replace(/\.git$/i, "").trim();
    if (/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(text)) return text;
    return "";
}

async function githubApi(path) {
    const response = await fetch(`${GITHUB_API_BASE}${path}`, {
        headers: {
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2026-03-10"
        }
    });

    if (response.status === 404) throw new Error("GitHub profile or repository not found.");
    if (response.status === 403 || response.status === 429) throw new Error("GitHub API rate limit reached. Try again later.");
    if (!response.ok) throw new Error(`GitHub API request failed (${response.status}).`);
    return response.json();
}

async function githubApiOptional(path) {
    try { return await githubApi(path); }
    catch (error) { return null; }
}

function githubDaysSince(dateString) {
    if (!dateString) return Infinity;
    const time = new Date(dateString).getTime();
    if (Number.isNaN(time)) return Infinity;
    return Math.max(0, (Date.now() - time) / (1000 * 60 * 60 * 24));
}

function normalizeToken(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9+#.]+/g, "")
        .replace(/\.js$/i, "js");
}

const PROJECT_STOP_WORDS = new Set([
    "project", "platform", "system", "application", "app",
    "website", "web", "using", "based", "powered", "tool",
    "management", "solution", "development", "developmental",
    "the", "and", "for", "with", "from", "into", "this"
]);

function tokenize(value) {
    return String(value || "")
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/i)
        .map(token => token.trim())
        .filter(token => token.length >= 3 && !PROJECT_STOP_WORDS.has(token));
}

function buildResumeSkillSet(resume) {
    return new Set((resume.skills || []).map(normalizeToken).filter(Boolean));
}

function buildProjectSearchText(project) {
    return [
        project && project.title,
        project && project.description,
        ...(project && project.technologies || []),
        ...(project && project.highlights || [])
    ].filter(Boolean).join(" ").toLowerCase();
}

function buildRepoSearchText(repo) {
    return [
        repo.name,
        repo.description,
        repo.language,
        ...(repo.topics || []),
        ...(repo.__languages || []),
        repo.__readmeText || ""
    ].filter(Boolean).join(" ").toLowerCase();
}

function normalizeUrl(value) {
    return String(value || "").trim().replace(/\/$/, "").toLowerCase();
}

function projectMatchesRepo(project, repo) {
    if (!project || !repo) return { matched: false, confidence: 0, reasons: [] };

    const explicitUrl = normalizeUrl(project.github);
    const repoUrl = normalizeUrl(repo.html_url);

    if (explicitUrl && repoUrl && explicitUrl === repoUrl) {
        return {
            matched: true,
            confidence: 100,
            reasons: ["Exact GitHub URL is linked in the resume."]
        };
    }

    const repoNameTokens = new Set(tokenize(repo.name));
    const repoTextTokens = new Set(tokenize(buildRepoSearchText(repo)));
    const titleTokens = tokenize(project.title);
    const descriptionTokens = tokenize(project.description).filter(t => t.length >= 5).slice(0, 30);
    const technologies = (project.technologies || []).map(normalizeToken).filter(Boolean);

    let confidence = 0;
    const reasons = [];

    // 1. Project title -> repository name: strongest inferred signal.
    const titleHits = titleTokens.filter(token => repoNameTokens.has(token) || repo.name.toLowerCase().includes(token));
    if (titleHits.length) {
        const ratio = titleTokens.length ? titleHits.length / titleTokens.length : 0;
        confidence += Math.min(45, Math.round(ratio * 45));
        reasons.push(`${titleHits.length} project title keyword${titleHits.length > 1 ? "s" : ""} match the repository name.`);
    }

    // 2. Resume technologies -> GitHub language/topics/README.
    const technologyHits = technologies.filter(technology => {
        return repoTextTokens.has(technology) || buildRepoSearchText(repo).replace(/[^a-z0-9+#.]/g, "").includes(technology);
    });
    if (technologyHits.length) {
        confidence += Math.min(30, technologyHits.length * 10);
        reasons.push(`${technologyHits.length} resume technolog${technologyHits.length > 1 ? "ies" : "y"} found in GitHub evidence.`);
    }

    // 3. Description -> README/repository metadata overlap.
    const descriptionHits = descriptionTokens.filter(token => repoTextTokens.has(token));
    if (descriptionHits.length >= 2) {
        confidence += Math.min(20, descriptionHits.length * 4);
        reasons.push(`${descriptionHits.length} description keywords overlap with repository evidence.`);
    }

    // 4. GitHub metadata quality adds only a small amount; it cannot create a match alone.
    if (repo.description && repo.description.trim()) confidence += 2;
    if (repo.__hasReadme) confidence += 3;

    confidence = Math.min(100, confidence);

    return {
        matched: confidence >= 40,
        confidence,
        reasons
    };
}

function matchResumeProjectsToRepos(projects, repos) {
    const matches = [];

    (projects || []).forEach(project => {
        let best = null;

        repos.forEach(repo => {
            const result = projectMatchesRepo(project, repo);
            if (!best || result.confidence > best.match.confidence) {
                best = { project, repo, match: result };
            }
        });

        if (best && best.match.matched) {
            matches.push({
                projectTitle: best.project.title,
                repository: best.repo.name,
                repositoryUrl: best.repo.html_url,
                confidence: best.match.confidence,
                reasons: best.match.reasons
            });
        }
    });

    return matches.sort((a, b) => b.confidence - a.confidence);
}

function decodeBase64UTF8(value) {
    try {
        const binary = atob(String(value || "").replace(/\n/g, ""));
        const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        return new TextDecoder("utf-8").decode(bytes);
    } catch (error) {
        return "";
    }
}

async function enrichRepositories(username, repos, resume) {
    // Inspect recent original repositories plus repositories whose names
    // contain words from resume project titles. This improves project
    // verification without requesting README/language data for every repo.
    const projectTokens = new Set(
        (resume.projects || []).flatMap(project => tokenize(project.title)).slice(0, 30)
    );

    const candidates = repos
        .filter(repo => !repo.fork)
        .map(repo => {
            const name = repo.name.toLowerCase();
            const projectHit = [...projectTokens].some(token => name.includes(token));
            return { repo, projectHit };
        })
        .sort((a, b) => {
            if (a.projectHit !== b.projectHit) return a.projectHit ? -1 : 1;
            return new Date(b.repo.pushed_at || b.repo.updated_at || 0) - new Date(a.repo.pushed_at || a.repo.updated_at || 0);
        })
        .slice(0, 10)
        .map(item => item.repo);

    for (const repo of candidates) {
        const readme = await githubApiOptional(
            `/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/readme`
        );

        repo.__hasReadme = Boolean(readme);
        repo.__readmeText = readme && readme.content ? decodeBase64UTF8(readme.content) : "";

        const languageMap = await githubApiOptional(
            `/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/languages`
        );

        repo.__languages = languageMap && typeof languageMap === "object"
            ? Object.keys(languageMap)
            : [];
    }

    return repos;
}

function scoreLiveGitHub(profile, repos, resume) {
    let score = 0;
    const feedback = [];
    const strengths = [];

    // 1. Profile quality - 2
    const profileFields = [profile.name, profile.bio, profile.blog, profile.location];
    const completedFields = profileFields.filter(Boolean).length;
    if (completedFields >= 3) {
        score += 2;
        strengths.push("GitHub profile is well populated.");
    } else if (completedFields >= 1) {
        score += 1;
        feedback.push("Complete your GitHub profile with a clearer bio and portfolio information.");
    } else {
        feedback.push("Add a professional GitHub bio and profile information.");
    }

    // 2. Public portfolio - 2
    const publicRepos = Number(profile.public_repos || repos.length || 0);
    const originalRepos = repos.filter(repo => !repo.fork);
    if (publicRepos >= 8 && originalRepos.length >= 5) score += 2;
    else if (publicRepos >= 3 && originalRepos.length >= 2) score += 1;
    else feedback.push("Build a stronger public portfolio with more polished original repositories.");

    // 3. Recent activity - 2
    const recentRepos = repos.filter(repo => githubDaysSince(repo.pushed_at) <= 180);
    if (recentRepos.length >= 3) {
        score += 2;
        strengths.push("GitHub shows recent repository activity.");
    } else if (recentRepos.length >= 1) {
        score += 1;
        feedback.push("Increase recent GitHub activity by maintaining and updating your strongest projects.");
    } else {
        feedback.push("Your public repositories do not show much recent activity.");
    }

    // 4. Original-project quality - 2
    const totalStars = originalRepos.reduce((sum, repo) => sum + Number(repo.stargazers_count || 0), 0);
    const meaningfulOriginalRepos = originalRepos.filter(repo =>
        String(repo.description || "").trim() || Number(repo.size || 0) > 50 || Number(repo.stargazers_count || 0) > 0
    );
    if (totalStars >= 10 || meaningfulOriginalRepos.length >= 5) {
        score += 2;
        strengths.push("GitHub contains a meaningful set of original projects.");
    } else if (meaningfulOriginalRepos.length >= 2) score += 1;
    else feedback.push("Prioritize a few substantial original projects over many small repositories.");

    // 5. README/documentation - 2
    const inspectedRepos = originalRepos
        .slice()
        .sort((a, b) => new Date(b.pushed_at || b.updated_at || 0) - new Date(a.pushed_at || a.updated_at || 0))
        .filter(repo => repo.__hasReadme !== undefined)
        .slice(0, 5);
    const reposWithReadme = inspectedRepos.filter(repo => repo.__hasReadme).length;
    const readmeRatio = inspectedRepos.length ? reposWithReadme / inspectedRepos.length : 0;
    if (readmeRatio >= 0.8) {
        score += 2;
        strengths.push("Strong README coverage across inspected original repositories.");
    } else if (readmeRatio >= 0.4) {
        score += 1;
        feedback.push("Add clear README files to your most important repositories.");
    } else {
        feedback.push("Improve repository documentation with README files, setup steps, features, and screenshots where useful.");
    }

    // 6. Resume <-> GitHub technology evidence - 2
    const resumeSkills = buildResumeSkillSet(resume);
    const githubTechnologies = new Set();
    repos.forEach(repo => {
        if (repo.language) githubTechnologies.add(normalizeToken(repo.language));
        (repo.__languages || []).forEach(language => githubTechnologies.add(normalizeToken(language)));
        (repo.topics || []).forEach(topic => githubTechnologies.add(normalizeToken(topic)));
    });

    let matchingSkills = 0;
    resumeSkills.forEach(skill => {
        if (githubTechnologies.has(skill)) matchingSkills += 1;
    });
    const skillRatio = resumeSkills.size ? matchingSkills / resumeSkills.size : 0;
    if (skillRatio >= 0.20) {
        score += 2;
        strengths.push("Public GitHub repositories provide evidence for several resume technologies.");
    } else if (matchingSkills > 0) {
        score += 1;
        feedback.push("Show more of your resume's key technologies in public GitHub projects.");
    } else {
        feedback.push("Your public repositories do not strongly verify the technologies listed on the resume.");
    }

    // 7. Resume project <-> repository verification - 3
    const projectMatches = matchResumeProjectsToRepos(
        resume.projects || [],
        originalRepos
    );

    if (projectMatches.length >= 3) {
        score += 3;
        strengths.push("Multiple resume projects have strong GitHub evidence.");
    } else if (projectMatches.length >= 2) {
        score += 2;
        strengths.push("Several resume projects have identifiable GitHub evidence.");
        feedback.push("Link your remaining resume projects directly to their GitHub repositories.");
    } else if (projectMatches.length === 1) {
        score += 1;
        feedback.push("Link more resume projects directly to their matching GitHub repositories.");
    } else if ((resume.projects || []).length) {
        feedback.push("We could not confidently match the listed resume projects to public GitHub repositories.");
    }

    return {
        score: Math.min(score, 15),
        feedback: [...new Set(feedback)],
        strengths: [...new Set(strengths)],
        projectMatches,
        metrics: {
            username: profile.login,
            publicRepos,
            originalRepos: originalRepos.length,
            followers: Number(profile.followers || 0),
            totalStars,
            recentRepos: recentRepos.length,
            readmeCoverage: Math.round(readmeRatio * 100),
            matchingResumeSkills: matchingSkills,
            resumeSkillEvidencePercent: Math.round(skillRatio * 100),
            matchedResumeProjects: projectMatches.length,
            languages: [...githubTechnologies]
        }
    };
}

async function analyzeGitHubProfile(githubUrl, resume = {}) {
    const username = extractGitHubUsername(githubUrl);

    if (!username) {
        return {
            available: false,
            score: 0,
            maxScore: 15,
            feedback: ["A valid GitHub profile URL was not found in the resume."],
            strengths: [],
            metrics: {},
            projectMatches: []
        };
    }

    const cacheKey = `${GITHUB_CACHE_PREFIX}${username}`;

    try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && parsed.savedAt && Date.now() - parsed.savedAt < 15 * 60 * 1000) {
                return parsed.analysis;
            }
        }
    } catch (error) {}

    try {
        console.log("========== GITHUB ANALYSIS ==========");
        console.log("GitHub Username:", username);

        const profile = await githubApi(`/users/${encodeURIComponent(username)}`);
        const repos = await githubApi(`/users/${encodeURIComponent(username)}/repos?type=owner&sort=updated&per_page=100`);
        const enrichedRepos = await enrichRepositories(username, repos, resume);

        const analysis = {
            available: true,
            username,
            profile,
            repositories: enrichedRepos,
            ...scoreLiveGitHub(profile, enrichedRepos, resume)
        };

        try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), analysis }));
        } catch (error) {}

        console.log("GitHub Analysis:", analysis);
        console.log("GitHub Score:", analysis.score, "/ 15");
        console.log("Project Matches:", analysis.projectMatches);
        console.log("====================================");

        return analysis;
    } catch (error) {
        console.warn("GitHub analysis could not be completed:", error);
        return {
            available: false,
            username,
            score: 0,
            maxScore: 15,
            feedback: [`GitHub analysis could not be completed: ${error.message}`],
            strengths: [],
            metrics: {},
            projectMatches: []
        };
    }
}

function applyGitHubAnalysisToATSResult(result, githubAnalysis) {
    if (!result || !githubAnalysis) return result;

    const previousScore = Number(result.sections && result.sections.github || 0);
    const liveScore = Math.max(0, Math.min(15, Number(githubAnalysis.score || 0)));

    result.total = Math.max(0, Number(result.total || 0) - previousScore + liveScore);
    result.percentage = result.total;
    result.sections.github = liveScore;

    const oldGithubFeedback = new Set([
        "Add your GitHub profile so recruiters can verify your technical work.",
        "Use a complete GitHub profile URL.",
        "Link more of your strongest projects to GitHub.",
        "Link your projects to GitHub so your technical work can be verified.",
        "Connect GitHub repositories with clearly documented project technologies.",
        "Build a stronger public GitHub portfolio with multiple polished projects."
    ]);

    result.feedback = (result.feedback || []).filter(message => !oldGithubFeedback.has(message));
    result.feedback.push(...(githubAnalysis.feedback || []));
    result.feedback = [...new Set(result.feedback)];

    result.grade = result.total >= 90 ? "A+" : result.total >= 80 ? "A" : result.total >= 70 ? "B" : result.total >= 60 ? "C" : "D";
    result.status = result.total >= 90 ? "Excellent" : result.total >= 80 ? "Very Good" : result.total >= 70 ? "Good" : result.total >= 60 ? "Average" : "Needs Improvement";
    result.githubAnalysis = githubAnalysis;

    return result;
}
