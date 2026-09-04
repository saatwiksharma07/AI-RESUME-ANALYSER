// GO RESUME — GitHub Evidence Analyzer V7
// Bidirectional project evidence: Resume <-> GitHub.
(function () {
  function norm(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function tokens(v) { return norm(v).split(/\s+/).filter(x => x.length >= 3); }
  function overlap(a, b) { const A = new Set(tokens(a)), B = new Set(tokens(b)); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / Math.max(1, Math.min(A.size, B.size)); }
  function urlUsername(value) { const m = String(value || '').match(/github\.com\/([A-Za-z0-9-]+)/i); return m ? m[1] : ''; }
  function unique(arr) { return [...new Set(arr.filter(Boolean))]; }
  async function getJson(url) { const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error(`GitHub request failed (${r.status})`); return r.json(); }

  async function analyzeGitHubProfileV7(githubUrl, resume) {
    const username = urlUsername(githubUrl || resume?.github);
    if (!username) return { available:false, verified:false, applicable:true, score:0, maxScore:3, feedback:['No public GitHub profile was found in the resume.'], strengths:[], metrics:{}, projectMatches:[], githubOnlyProjects:[] };

    const [user, repos] = await Promise.all([
      getJson(`https://api.github.com/users/${encodeURIComponent(username)}`),
      getJson(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`)
    ]);
    const publicRepos = (Array.isArray(repos) ? repos : []).filter(r => !r.fork && !r.archived);
    const resumeProjects = Array.isArray(resume?.projects) ? resume.projects : [];
    const resumeSkills = Array.isArray(resume?.skills) ? resume.skills : [];

    const projectMatches = resumeProjects.map(project => {
      const pName = typeof project === 'string' ? project : (project.name || project.title || '');
      const pText = typeof project === 'string' ? project : [project.name, project.description, project.technologies, project.techStack].flat().join(' ');
      let best = null;
      publicRepos.forEach(repo => {
        const nameScore = overlap(pName, repo.name);
        const textScore = overlap(pText, [repo.name, repo.description, repo.language, ...(repo.topics || [])].join(' '));
        const score = Math.round(Math.min(100, nameScore * 65 + textScore * 35));
        if (!best || score > best.confidence) best = { resumeProject:pName, repository:repo.name, url:repo.html_url, confidence:score, reason: score >= 70 ? 'Strong name/description evidence' : score >= 45 ? 'Partial project similarity' : 'Weak similarity' };
      });
      return best;
    }).filter(Boolean);

    const matchedRepoNames = new Set(projectMatches.filter(x => x.confidence >= 55).map(x => x.repository));
    const githubOnlyProjects = publicRepos.filter(repo => !matchedRepoNames.has(repo.name) && (repo.description || repo.language || (repo.stargazers_count || 0) > 0)).slice(0, 8).map(repo => ({ name:repo.name, url:repo.html_url, description:repo.description || '', language:repo.language || '', stars:repo.stargazers_count || 0, updatedAt:repo.updated_at }));

    const repoText = publicRepos.map(r => [r.name, r.description, r.language, ...(r.topics || [])].join(' ')).join(' ');
    const verifiedSkills = unique(resumeSkills.filter(skill => overlap(skill, repoText) >= 0.5));
    const strongMatches = projectMatches.filter(x => x.confidence >= 70);
    const projectEvidence = resumeProjects.length ? Math.min(1, strongMatches.length / Math.max(1, resumeProjects.length)) : Math.min(1, githubOnlyProjects.length / 3);
    const skillEvidence = resumeSkills.length ? Math.min(1, verifiedSkills.length / Math.max(1, Math.min(10, resumeSkills.length))) : 0;
    const accountEvidence = user && user.type === 'User' ? 1 : 0;
    const score = Math.max(0, Math.min(3, Math.round(accountEvidence + skillEvidence + projectEvidence)));

    return {
      available:true, verified:true, applicable:true, score, maxScore:3,
      metrics:{ username:user.login, publicRepos:publicRepos.length, followers:user.followers || 0, following:user.following || 0, verifiedSkills:verifiedSkills.length, verifiedProjects:strongMatches.length, githubOnlyProjects:githubOnlyProjects.length },
      verifiedSkills, projectMatches, githubOnlyProjects,
      strengths:[accountEvidence ? 'Public GitHub account verified' : '', strongMatches.length ? `${strongMatches.length} resume project(s) matched to GitHub` : '', githubOnlyProjects.length ? `${githubOnlyProjects.length} additional GitHub project(s) found` : '', verifiedSkills.length ? `${verifiedSkills.length} resume skill(s) supported by GitHub evidence` : ''].filter(Boolean),
      feedback:[
        !resumeProjects.length && githubOnlyProjects.length ? `${githubOnlyProjects.length} GitHub project(s) were found but are not listed in the resume. Consider adding your strongest projects.` : '',
        resumeProjects.length && !strongMatches.length ? 'No strong GitHub matches were found for the projects listed in the resume.' : ''
      ].filter(Boolean)
    };
  }

  window.analyzeGitHubProfileV7 = analyzeGitHubProfileV7;
})();
