// GO RESUME — GitHub Evidence Analyzer V9
// Fresh file to eliminate stale/corrupted analyzer cache.
(function () {
  "use strict";

  function norm(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  var STOP = {
    the: true, and: true, for: true, with: true, from: true,
    project: true, application: true, app: true, platform: true,
    website: true, web: true, system: true, using: true, built: true,
    based: true, ai: true, powered: true
  };

  function tokens(value) {
    var parts = norm(value).split(/\s+/);
    var out = [];
    for (var i = 0; i < parts.length; i += 1) {
      if (parts[i].length >= 3 && !STOP[parts[i]]) out.push(parts[i]);
    }
    return out;
  }

  function overlap(a, b) {
    var aa = tokens(a);
    var bb = tokens(b);
    if (!aa.length || !bb.length) return 0;
    var hits = 0;
    for (var i = 0; i < aa.length; i += 1) {
      for (var j = 0; j < bb.length; j += 1) {
        if (aa[i] === bb[j]) {
          hits += 1;
          break;
        }
      }
    }
    return hits / Math.max(1, Math.min(aa.length, bb.length));
  }

  function firstMeaningful(value) {
    var list = tokens(value);
    return list.length ? list[0] : "";
  }

  function username(value) {
    var match = String(value || "").match(/github\.com\/([A-Za-z0-9-]+)/i);
    return match ? match[1] : "";
  }

  var GENERIC = {
    test: true, testing: true, demo: true, practice: true, practise: true,
    hello: true, "hello world": true, assignment: true, assignments: true,
    temp: true, temporary: true, sample: true, samples: true,
    learning: true, learn: true, college: true, "college project": true,
    "portfolio assets": true, config: true, configs: true,
    dotfiles: true, dotfile: true, starter: true, template: true
  };

  function isGenericRepo(name) {
    var value = norm(name);
    if (GENERIC[value]) return true;
    for (var key in GENERIC) {
      if (Object.prototype.hasOwnProperty.call(GENERIC, key)) {
        if (value.indexOf(key + " ") === 0) return true;
      }
    }
    return false;
  }

  function requestJson(url) {
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (response) {
      if (!response.ok) throw new Error("GitHub request failed (" + response.status + ")");
      return response.json();
    });
  }

  function projectText(project) {
    if (typeof project === "string") return project;
    if (!project) return "";
    return [
      project.name,
      project.title,
      project.description,
      project.technologies,
      project.techStack,
      project.highlights
    ].join(" ");
  }

  function projectName(project) {
    if (typeof project === "string") return project;
    if (!project) return "";
    return project.name || project.title || "";
  }

  function projectConfidence(project, repo) {
    var pName = projectName(project);
    var pText = projectText(project);
    var rText = [repo.name, repo.description, repo.language, (repo.topics || []).join(" ")].join(" ");
    var pn = norm(pName);
    var rn = norm(repo.name);
    var pFirst = firstMeaningful(pName);
    var rFirst = firstMeaningful(repo.name);
    var confidence = 0;

    if (pn && rn && pn === rn) confidence = 98;
    else if (pn && rn && (pn.indexOf(rn) >= 0 || rn.indexOf(pn) >= 0)) confidence = 88;
    else if (pFirst && rFirst && pFirst === rFirst) confidence = 80;
    else {
      confidence = Math.round(
        overlap(pName, repo.name) * 60 +
        overlap(pText, rText) * 25 +
        overlap((project && project.technologies) || "", [repo.language, (repo.topics || []).join(" ")].join(" ")) * 15
      );
    }

    if (confidence < 80 && overlap(pName, repo.name) >= 0.5) {
      confidence = Math.max(confidence, 65);
    }
    return Math.min(100, confidence);
  }

  function repoRelevance(repo, resumeSkills) {
    var text = [repo.name, repo.description, repo.language, (repo.topics || []).join(" ")].join(" ");
    var hits = 0;
    var limit = Math.min(12, resumeSkills.length);
    for (var i = 0; i < resumeSkills.length; i += 1) {
      if (i >= limit) break;
      if (overlap(resumeSkills[i], text) >= 0.5) hits += 1;
    }
    var ratio = resumeSkills.length ? hits / limit : 0;
    var score = ratio * 0.65;
    if (String(repo.description || "").trim()) score += 0.15;
    if (repo.language || (repo.topics && repo.topics.length)) score += 0.12;
    if (Number(repo.stargazers_count || 0) > 0) score += 0.05;
    if (repo.updated_at) score += 0.03;
    if (isGenericRepo(repo.name)) score *= 0.25;
    return { score: score, skillHits: hits };
  }

  window.analyzeGitHubProfileV9 = function (githubUrl, resume) {
    var candidate = resume || {};
    var profile = username(githubUrl || candidate.github);

    if (!profile) {
      return Promise.resolve({
        available: false,
        verified: false,
        applicable: true,
        score: 0,
        maxScore: 3,
        feedback: ["No public GitHub profile was found in the resume."],
        strengths: [],
        metrics: {},
        projectMatches: [],
        githubOnlyProjects: []
      });
    }

    return Promise.all([
      requestJson("https://api.github.com/users/" + encodeURIComponent(profile)),
      requestJson("https://api.github.com/users/" + encodeURIComponent(profile) + "/repos?per_page=100&sort=updated")
    ]).then(function (responses) {
      var user = responses[0];
      var repos = Array.isArray(responses[1]) ? responses[1] : [];
      var publicRepos = repos.filter(function (repo) {
        return !repo.fork && !repo.archived;
      });
      var projects = Array.isArray(candidate.projects) ? candidate.projects : [];
      var skills = Array.isArray(candidate.skills) ? candidate.skills : [];
      var matches = [];

      for (var i = 0; i < projects.length; i += 1) {
        var best = null;
        for (var j = 0; j < publicRepos.length; j += 1) {
          var repo = publicRepos[j];
          var confidence = projectConfidence(projects[i], repo);
          if (!best || confidence > best.confidence) {
            best = {
              resumeProject: projectName(projects[i]),
              repository: repo.name,
              url: repo.html_url,
              confidence: confidence,
              reason: confidence >= 80 ? "Strong project identity/name evidence" : (confidence >= 55 ? "Partial project similarity" : "Weak similarity")
            };
          }
        }
        if (best) matches.push(best);
      }

      var matchedRepos = {};
      matches.forEach(function (match) {
        if (match.confidence >= 55) matchedRepos[match.repository] = true;
      });

      var relevant = [];
      for (var k = 0; k < publicRepos.length; k += 1) {
        var current = publicRepos[k];
        if (matchedRepos[current.name]) continue;
        var relevance = repoRelevance(current, skills);
        if (relevance.score >= 0.18) {
          relevant.push({ repo: current, relevance: relevance });
        }
      }

      relevant.sort(function (a, b) {
        if (b.relevance.score !== a.relevance.score) return b.relevance.score - a.relevance.score;
        return Number(b.repo.stargazers_count || 0) - Number(a.repo.stargazers_count || 0);
      });

      var only = relevant.slice(0, 8).map(function (item) {
        var repo = item.repo;
        return {
          name: repo.name,
          url: repo.html_url,
          description: repo.description || "",
          language: repo.language || "",
          topics: Array.isArray(repo.topics) ? repo.topics : [],
          stars: repo.stargazers_count || 0,
          updatedAt: repo.updated_at,
          relevance: Math.round(item.relevance.score * 100),
          skillHits: item.relevance.skillHits
        };
      });

      var repoText = publicRepos.map(function (repo) {
        return [repo.name, repo.description, repo.language, (repo.topics || []).join(" ")].join(" ");
      }).join(" ");
      var verifiedSkills = skills.filter(function (skill) {
        return overlap(skill, repoText) >= 0.5;
      }).filter(function (skill, index, list) {
        return list.indexOf(skill) === index;
      });

      var strong = matches.filter(function (match) { return match.confidence >= 80; });
      var projectEvidence = projects.length ? Math.min(1, strong.length / Math.max(1, projects.length)) : Math.min(1, only.length / 3);
      var skillEvidence = skills.length ? Math.min(1, verifiedSkills.length / Math.max(1, Math.min(10, skills.length))) : 0;
      var score = Math.max(0, Math.min(3, Math.round(1 + skillEvidence + projectEvidence)));

      return {
        available: true,
        verified: true,
        applicable: true,
        score: score,
        maxScore: 3,
        metrics: {
          username: user.login,
          publicRepos: publicRepos.length,
          followers: user.followers || 0,
          following: user.following || 0,
          verifiedSkills: verifiedSkills.length,
          verifiedProjects: strong.length,
          githubOnlyProjects: only.length
        },
        verifiedSkills: verifiedSkills,
        projectMatches: matches,
        githubOnlyProjects: only,
        strengths: [
          "Public GitHub account verified",
          strong.length ? strong.length + " resume project(s) matched to GitHub" : "",
          only.length ? only.length + " relevant GitHub project(s) found outside the resume" : "",
          verifiedSkills.length ? verifiedSkills.length + " resume skill(s) supported by GitHub evidence" : ""
        ].filter(Boolean),
        feedback: [
          only.length ? only.length + " relevant GitHub project(s) were found outside the resume project list." : "",
          projects.length && !strong.length && !only.length ? "No strong GitHub matches were found for the projects listed in the resume." : ""
        ].filter(Boolean)
      };
    });
  };
})();
