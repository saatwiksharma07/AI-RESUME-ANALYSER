// ============================================
// LIVE GITHUB PROFILE ANALYZER
// ============================================
// Public GitHub REST API only.
// No GitHub token is stored in the frontend.
//
// Produces a 15-point GitHub portfolio score from
// the public profile, repositories, activity signals,
// README coverage, stars, and resume consistency.
// ============================================

const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_CACHE_PREFIX = "resumeAnalyzer.github.";

function extractGitHubUsername(value) {

    if (!value) return "";

    const text = String(value).trim();

    const match = text.match(
        /(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i
    );

    if (match) {
        return match[1].replace(/\.git$/i, "").trim();
    }

    if (/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/i.test(text)) {
        return text;
    }

    return "";
}

async function githubApi(path) {

    const response = await fetch(
        `${GITHUB_API_BASE}${path}`,
        {
            headers: {
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2026-03-10"
            }
        }
    );

    if (response.status === 404) {
        throw new Error("GitHub profile not found.");
    }

    if (response.status === 403 || response.status === 429) {
        throw new Error("GitHub API rate limit reached. Try again later.");
    }

    if (!response.ok) {
        throw new Error(`GitHub API request failed (${response.status}).`);
    }

    return response.json();
}

async function githubApiOptional(path) {

    try {
        return await githubApi(path);
    } catch (error) {
        return null;
    }
}

function githubDaysSince(dateString) {

    if (!dateString) return Infinity;

    const time = new Date(dateString).getTime();

    if (Number.isNaN(time)) return Infinity;

    return Math.max(
        0,
        (Date.now() - time) / (1000 * 60 * 60 * 24)
    );
}

function normalizeSkill(value) {

    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9+#.-]/g, "")
        .replace(/\.js$/i, "js");
}

function buildResumeSkillSet(resume) {

    return new Set(
        (resume.skills || [])
            .map(normalizeSkill)
            .filter(Boolean)
    );
}

function repoSearchText(repo) {

    return [
        repo.name,
        repo.description,
        repo.language,
        ...(repo.topics || [])
    ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
}

function projectMatchesRepo(project, repo) {

    const projectTitle = String(
        project && project.title || ""
    ).toLowerCase();

    if (!projectTitle) return false;

    const repoName = String(
        repo && repo.name || ""
    ).toLowerCase();

    const projectWords = projectTitle
        .split(/[^a-z0-9]+/i)
        .filter(word => word.length >= 4);

    return projectWords.some(word =>
        repoName.includes(word)
    );
}

function scoreLiveGitHub(profile, repos, resume) {

    let score = 0;
    const feedback = [];
    const strengths = [];

    // ----------------------------------------
    // 1. Profile quality - 2
    // ----------------------------------------

    const profileFields = [
        profile.name,
        profile.bio,
        profile.blog,
        profile.location
    ];

    const completedFields = profileFields.filter(Boolean).length;

    if (completedFields >= 3) {
        score += 2;
        strengths.push("GitHub profile is well populated.");
    } else if (completedFields >= 1) {
        score += 1;
        feedback.push("Complete your GitHub profile with a clear name, bio, and portfolio information.");
    } else {
        feedback.push("Add a professional bio and profile information to GitHub.");
    }

    // ----------------------------------------
    // 2. Public repositories - 2
    // ----------------------------------------

    const publicRepos = Number(profile.public_repos || repos.length || 0);

    if (publicRepos >= 8) score += 2;
    else if (publicRepos >= 3) score += 1;
    else feedback.push("Build a stronger public GitHub portfolio with more polished repositories.");

    // ----------------------------------------
    // 3. Activity - 2
    // ----------------------------------------

    const recentRepos = repos.filter(repo =>
        githubDaysSince(repo.pushed_at) <= 180
    );

    if (recentRepos.length >= 3) {
        score += 2;
        strengths.push("GitHub shows recent repository activity.");
    } else if (recentRepos.length >= 1) {
        score += 1;
        feedback.push("Increase recent GitHub activity by maintaining and updating your projects.");
    } else {
        feedback.push("Your public repositories do not show much recent activity.");
    }

    // ----------------------------------------
    // 4. Repository quality / engagement - 2
    // ----------------------------------------

    const totalStars = repos.reduce(
        (sum, repo) => sum + Number(repo.stargazers_count || 0),
        0
    );

    const nonForkRepos = repos.filter(repo => !repo.fork);

    if (totalStars >= 10 || nonForkRepos.length >= 5) {
        score += 2;
        strengths.push("GitHub contains a meaningful set of public projects.");
    } else if (nonForkRepos.length >= 2) {
        score += 1;
    } else {
        feedback.push("Focus on publishing a few polished, original repositories rather than only small or forked projects.");
    }

    // ----------------------------------------
    // 5. README coverage - 2
    // ----------------------------------------

    const reposWithReadme = repos.filter(
        repo => repo.__hasReadme
    ).length;

    const readmeRatio = repos.length
        ? reposWithReadme / Math.min(repos.length, 5)
        : 0;

    if (readmeRatio >= 0.8) {
        score += 2;
        strengths.push("Strong README coverage across featured repositories.");
    } else if (readmeRatio >= 0.4) {
        score += 1;
        feedback.push("Add clear README files to your most important repositories.");
    } else {
        feedback.push("Improve repository documentation with README files, setup steps, features, and screenshots where useful.");
    }

    // ----------------------------------------
    // 6. Resume ↔ GitHub technology consistency - 3
    // ----------------------------------------

    const resumeSkills = buildResumeSkillSet(resume);

    const githubLanguages = new Set(
        repos
            .map(repo => normalizeSkill(repo.language))
            .filter(Boolean)
    );

    let matchingSkills = 0;

    resumeSkills.forEach(skill => {
        if (githubLanguages.has(skill)) {
            matchingSkills += 1;
        }
    });

    const skillRatio = resumeSkills.size
        ? matchingSkills / resumeSkills.size
        : 0;

    if (skillRatio >= 0.20) {
        score += 3;
        strengths.push("GitHub languages provide evidence for skills listed on the resume.");
    } else if (skillRatio > 0) {
        score += 2;
        feedback.push("Show more of your resume's key technologies in public GitHub projects.");
    } else {
        feedback.push("Your public repository languages do not strongly verify the technologies listed on the resume.");
    }

    // ----------------------------------------
    // 7. Resume project ↔ GitHub consistency - 2
    // ----------------------------------------

    const matchedProjects = (resume.projects || []).filter(project => {

        const explicitUrl = String(
            project && project.github || ""
        ).toLowerCase();

        const explicitMatch = repos.some(repo =>
            explicitUrl &&
            explicitUrl.includes(String(repo.html_url || "").toLowerCase())
        );

        return explicitMatch || repos.some(repo =>
            projectMatchesRepo(project, repo)
        );

    }).length;

    if (matchedProjects >= 2) {
        score += 2;
        strengths.push("Resume projects have identifiable GitHub evidence.");
    } else if (matchedProjects === 1) {
        score += 1;
        feedback.push("Link more resume projects directly to their GitHub repositories.");
    } else {
        feedback.push("Link the projects listed on your resume to matching GitHub repositories.");
    }

    return {
        score: Math.min(score, 15),
        feedback,
        strengths,
        metrics: {
            username: profile.login,
            publicRepos,
            followers: Number(profile.followers || 0),
            totalStars,
            recentRepos: recentRepos.length,
            readmeCoverage: Math.round(readmeRatio * 100),
            matchingResumeSkills: matchingSkills,
            matchedResumeProjects: matchedProjects,
            languages: [...githubLanguages]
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
            feedback: [
                "A valid GitHub profile URL was not found in the resume."
            ],
            strengths: [],
            metrics: {}
        };
    }

    const cacheKey =
        `${GITHUB_CACHE_PREFIX}${username}`;

    try {

        const cached = sessionStorage.getItem(cacheKey);

        if (cached) {
            const parsed = JSON.parse(cached);

            if (
                parsed &&
                parsed.savedAt &&
                Date.now() - parsed.savedAt < 15 * 60 * 1000
            ) {
                return parsed.analysis;
            }
        }

    } catch (error) {
        // Ignore cache errors.
    }

    try {

        console.log("========== GITHUB ANALYSIS ==========");
        console.log("GitHub Username:", username);

        const profile = await githubApi(
            `/users/${encodeURIComponent(username)}`
        );

        const repos = await githubApi(
            `/users/${encodeURIComponent(username)}/repos?type=owner&sort=updated&per_page=100`
        );

        // Inspect the five most recently updated public repositories.
        // This keeps API usage controlled while still checking documentation.
        const featuredRepos = repos
            .filter(repo => !repo.fork)
            .slice(0, 5);

        for (const repo of featuredRepos) {

            const readme = await githubApiOptional(
                `/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/readme`
            );

            repo.__hasReadme = Boolean(readme);
        }

        const analysis = {
            available: true,
            username,
            profile,
            repositories: repos,
            ...scoreLiveGitHub(profile, repos, resume)
        };

        try {
            sessionStorage.setItem(
                cacheKey,
                JSON.stringify({
                    savedAt: Date.now(),
                    analysis
                })
            );
        } catch (error) {
            // Ignore storage errors.
        }

        console.log("GitHub Analysis:", analysis);
        console.log("GitHub Score:", analysis.score, "/ 15");
        console.log("====================================");

        return analysis;

    } catch (error) {

        console.warn(
            "GitHub analysis could not be completed:",
            error
        );

        return {
            available: false,
            username,
            score: 0,
            maxScore: 15,
            feedback: [
                `GitHub analysis could not be completed: ${error.message}`
            ],
            strengths: [],
            metrics: {}
        };
    }
}

function applyGitHubAnalysisToATSResult(result, githubAnalysis) {

    if (!result || !githubAnalysis) {
        return result;
    }

    const previousScore = Number(
        result.sections && result.sections.github || 0
    );

    const liveScore = Math.max(
        0,
        Math.min(15, Number(githubAnalysis.score || 0))
    );

    result.total =
        Math.max(
            0,
            Number(result.total || 0) - previousScore + liveScore
        );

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

    result.feedback = (result.feedback || [])
        .filter(message => !oldGithubFeedback.has(message));

    result.feedback.push(
        ...(githubAnalysis.feedback || [])
    );

    result.grade =
        result.total >= 90 ? "A+" :
        result.total >= 80 ? "A" :
        result.total >= 70 ? "B" :
        result.total >= 60 ? "C" :
        "D";

    result.status =
        result.total >= 90 ? "Excellent" :
        result.total >= 80 ? "Very Good" :
        result.total >= 70 ? "Good" :
        result.total >= 60 ? "Average" :
        "Needs Improvement";

    result.githubAnalysis = githubAnalysis;

    return result;
}
