// GO RESUME — Skill Gap Difficulty V2
// Groups Job Match missing skills into Easy / Medium / Hard after the canonical
// evidence bridge has populated the Job Match result.
(function () {
  "use strict";

  const EASY = new Set([
    "html", "css", "git", "github", "rest api", "testing", "figma"
  ]);

  const HARD = new Set([
    "c++", "c#", "kubernetes", "machine learning", "deep learning",
    "generative ai", "llm", "rag", "pytorch", "tensorflow",
    "scikit-learn", "data structures", "algorithms"
  ]);

  const normalize = value => String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  function difficulty(skill) {
    const key = normalize(skill);
    if (HARD.has(key)) return "Hard";
    if (EASY.has(key)) return "Easy";
    return "Medium";
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function addStyles() {
    if (document.getElementById("goResumeDifficultyStyles")) return;
    const style = document.createElement("style");
    style.id = "goResumeDifficultyStyles";
    style.textContent = `
      .go-gap-difficulty{width:100%;margin:2px 0 12px}
      .go-gap-difficulty-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;font-size:10px;text-transform:uppercase;letter-spacing:.08em;opacity:.7}
      .go-gap-difficulty-items{display:flex;flex-wrap:wrap;gap:7px}
      .go-gap-skill{padding:7px 9px;border-radius:999px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.12);font-size:10px}
      .go-gap-skill small{display:inline;margin-left:5px;font-size:8px;opacity:.58;letter-spacing:.04em}
      .go-gap-easy .go-gap-skill{border-color:rgba(80,210,150,.28)}
      .go-gap-medium .go-gap-skill{border-color:rgba(255,190,80,.28)}
      .go-gap-hard .go-gap-skill{border-color:rgba(255,100,100,.28)}
    `;
    document.head.appendChild(style);
  }

  function getMissingSkills() {
    const result = window.latestJobMatchResult;
    if (result && Array.isArray(result.missingSkills)) {
      return result.missingSkills.filter(Boolean).map(String);
    }

    // Fallback for the brief period before the evidence bridge writes
    // latestJobMatchResult: read the raw missing-skill chips from the UI.
    const box = document.getElementById("jobMatchV2");
    if (!box) return [];
    return [...box.querySelectorAll(".jv-columns .jv-panel:nth-child(2) .jv-missing")]
      .map(node => node.textContent.replace(/\s*·\s*required\s*$/i, "").trim())
      .filter(Boolean);
  }

  function render() {
    const box = document.getElementById("jobMatchV2");
    if (!box) return false;

    const panels = box.querySelectorAll(".jv-columns .jv-panel");
    const target = panels[1] && panels[1].querySelector(".jv-chips");
    if (!target) return false;

    const skills = [...new Set(getMissingSkills())];
    if (!skills.length) return false;

    const groups = ["Easy", "Medium", "Hard"]
      .map(level => ({
        level,
        items: skills.filter(skill => difficulty(skill) === level).slice(0, 10)
      }))
      .filter(group => group.items.length);

    const signature = groups
      .map(group => group.level + ":" + group.items.join(","))
      .join("|");

    if (target.dataset.difficultySignature === signature) return true;

    target.innerHTML = groups.map(group => {
      const key = group.level.toLowerCase();
      const items = group.items.map(skill =>
        "<span class=\"go-gap-skill\">" +
        escapeHtml(skill) +
        "<small>" + group.level + "</small></span>"
      ).join("");

      return "<div class=\"go-gap-difficulty go-gap-" + key + "\">" +
        "<div class=\"go-gap-difficulty-head\"><strong>" +
        group.level +
        "</strong><span>" + group.items.length +
        (group.items.length === 1 ? " gap" : " gaps") +
        "</span></div><div class=\"go-gap-difficulty-items\">" +
        items + "</div></div>";
    }).join("");

    target.dataset.difficultySignature = signature;
    addStyles();
    return true;
  }

  function scheduleRender() {
    [0, 150, 500, 1000, 1800, 3000].forEach(delay => {
      window.setTimeout(render, delay);
    });
  }

  function bind() {
    addStyles();
    scheduleRender();

    const btn = document.getElementById("jobMatchBtn");
    if (btn && btn.dataset.difficultyBound !== "true") {
      btn.dataset.difficultyBound = "true";
      btn.addEventListener("click", scheduleRender);
    }
  }

  window.addEventListener("goResume:evidence-ready", scheduleRender);
  window.addEventListener("goResume:analysis-complete", scheduleRender);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }

  window.setTimeout(bind, 500);
  window.setTimeout(bind, 1500);
})();
