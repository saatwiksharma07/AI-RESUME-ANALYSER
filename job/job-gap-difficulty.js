// GO RESUME — Skill Gap Action Plans V3
// Adds Easy / Medium / Hard grouping plus practical next-step plans:
// What to learn -> What to build -> What evidence to add to the resume.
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

  const PLANS = {
    github: {
      learn: "GitHub workflows, branches, pull requests, issues and basic Actions.",
      build: "Create a public project with issues, pull requests and a simple CI workflow.",
      evidence: "Add the repository link and a bullet describing the workflow or collaboration outcome."
    },
    aws: {
      learn: "Core AWS services, IAM, EC2 or Lambda, S3, networking basics and deployment.",
      build: "Deploy a small API or full-stack app on AWS and document the architecture.",
      evidence: "Mention the AWS services used, deployment scope and a measurable result such as uptime or latency."
    },
    kubernetes: {
      learn: "Pods, deployments, services, config maps, secrets, health checks and scaling.",
      build: "Containerize a FastAPI app and deploy it to a local Kubernetes cluster with health checks.",
      evidence: "Document the Kubernetes deployment, service configuration and any scaling or reliability result."
    },
    "machine learning": {
      learn: "Supervised learning, preprocessing, feature engineering, evaluation metrics and model selection.",
      build: "Train and evaluate a model on a real dataset, expose predictions through an API and track metrics.",
      evidence: "Report the dataset, model, evaluation metric and measurable performance in a project bullet."
    },
    "deep learning": {
      learn: "Neural networks, loss functions, backpropagation, optimization and validation.",
      build: "Train a small image, text or tabular neural-network project and compare it with a baseline.",
      evidence: "State the architecture, dataset and evaluation result rather than only listing deep learning."
    },
    pytorch: {
      learn: "Tensors, datasets, dataloaders, modules, training loops, optimization and model evaluation.",
      build: "Build and train a small PyTorch model, then expose inference through an API.",
      evidence: "Add the model task, dataset, metric and inference/deployment details to the project."
    },
    tensorflow: {
      learn: "TensorFlow/Keras models, datasets, training, callbacks and evaluation.",
      build: "Train a small Keras model and package an inference endpoint or demo.",
      evidence: "Document the model, dataset, metric and practical outcome."
    },
    "generative ai": {
      learn: "LLM fundamentals, prompting, embeddings, retrieval, evaluation and responsible output handling.",
      build: "Build a grounded AI assistant that answers from a controlled document or knowledge base.",
      evidence: "Describe the use case, grounding approach and measurable quality or latency result."
    },
    llm: {
      learn: "Transformer basics, tokens, context windows, prompting, inference and evaluation.",
      build: "Build an LLM-powered feature with structured outputs and evaluation cases.",
      evidence: "Explain the model use, evaluation method and measurable product result."
    },
    rag: {
      learn: "Chunking, embeddings, vector search, retrieval, reranking and grounded generation.",
      build: "Create a document Q&A system with retrieval and citations.",
      evidence: "State the retrieval approach, corpus size and a measured retrieval/answer quality result."
    },
    "data structures": {
      learn: "Arrays, hash maps, stacks, queues, trees, heaps, graphs and complexity analysis.",
      build: "Solve a small set of problems and implement a practical feature using appropriate structures.",
      evidence: "Mention the relevant data structure and the performance improvement when it is measurable."
    },
    algorithms: {
      learn: "Searching, sorting, recursion, greedy methods, graph traversal and complexity analysis.",
      build: "Implement and benchmark several algorithms on a realistic dataset or application feature.",
      evidence: "Include the algorithm, complexity and measured performance where truthful."
    },
    "rest api": {
      learn: "HTTP methods, status codes, validation, authentication, pagination and API design.",
      build: "Create a documented REST API with validation, authentication and tests.",
      evidence: "Add endpoints, technologies, tests and a measurable API result to the project."
    },
    testing: {
      learn: "Unit, integration and API testing, fixtures, mocking and coverage.",
      build: "Add an automated test suite to an existing project and run it in CI.",
      evidence: "Report test count/coverage or a concrete reliability improvement."
    },
    git: {
      learn: "Branches, commits, merge/rebase, conflict resolution and clean repository history.",
      build: "Use a feature-branch workflow on a real project and document the contribution.",
      evidence: "Link the repository and describe the development workflow or collaboration result."
    },
    html: {
      learn: "Semantic HTML, forms, accessibility and responsive structure.",
      build: "Build an accessible responsive page from a real product requirement.",
      evidence: "Mention the page/product outcome and accessibility or performance improvements."
    },
    css: {
      learn: "Layout, Flexbox, Grid, responsive design, transitions and component styling.",
      build: "Rebuild a responsive product interface across desktop and mobile breakpoints.",
      evidence: "Describe the interface shipped and any measurable performance or usability result."
    },
    figma: {
      learn: "Auto layout, components, variants, grids and developer handoff.",
      build: "Design a complete product flow with reusable components and responsive states.",
      evidence: "Link the design and describe the shipped interface or handoff outcome."
    }
  };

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

  function planFor(skill) {
    const key = normalize(skill);
    return PLANS[key] || {
      learn: "Learn the core concepts, common tools and practical workflow for this skill.",
      build: "Build a small real-world project that uses this skill from setup through a working result.",
      evidence: "Add the project to your resume with the technology, your contribution and a measurable outcome where available."
    };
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
      .go-gap-difficulty{width:100%;margin:2px 0 13px}
      .go-gap-difficulty-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;font-size:10px;text-transform:uppercase;letter-spacing:.08em;opacity:.7}
      .go-gap-difficulty-items{display:flex;flex-wrap:wrap;gap:7px}
      .go-gap-skill{padding:7px 9px;border-radius:999px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.12);font-size:10px}
      .go-gap-skill small{display:inline;margin-left:5px;font-size:8px;opacity:.58;letter-spacing:.04em}
      .go-gap-easy .go-gap-skill{border-color:rgba(80,210,150,.28)}
      .go-gap-medium .go-gap-skill{border-color:rgba(255,190,80,.28)}
      .go-gap-hard .go-gap-skill{border-color:rgba(255,100,100,.28)}
      .go-gap-plan{margin-top:14px;padding-top:13px;border-top:1px solid rgba(255,255,255,.07)}
      .go-gap-plan-title{font-size:12px;font-weight:800;margin-bottom:9px}
      .go-gap-plan-card{border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.025);border-radius:12px;margin:7px 0;overflow:hidden}
      .go-gap-plan-summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 11px;font-size:11px;font-weight:700}
      .go-gap-plan-summary button{border:1px solid rgba(143,164,255,.22);background:rgba(95,140,255,.08);color:#fff;border-radius:8px;padding:5px 8px;font-size:9px;cursor:pointer}
      .go-gap-plan-details{display:none;padding:0 11px 11px}
      .go-gap-plan-card.open .go-gap-plan-details{display:block}
      .go-gap-plan-row{margin-top:8px;font-size:10px;line-height:1.5;opacity:.74}
      .go-gap-plan-row strong{display:block;font-size:9px;text-transform:uppercase;letter-spacing:.07em;opacity:.55;margin-bottom:2px}
      .go-gap-30{margin-top:12px;padding:10px 11px;border-radius:11px;background:rgba(95,140,255,.06);border:1px solid rgba(95,140,255,.13);font-size:10px;line-height:1.5;opacity:.78}
    `;
    document.head.appendChild(style);
  }

  function getMissingSkills() {
    const result = window.latestJobMatchResult;
    if (result && Array.isArray(result.missingSkills)) {
      return result.missingSkills.filter(Boolean).map(String);
    }

    const box = document.getElementById("jobMatchV2");
    if (!box) return [];
    return [...box.querySelectorAll(".jv-columns .jv-panel:nth-child(2) .jv-missing")]
      .map(node => node.textContent.replace(/\s*·\s*required\s*$/i, "").trim())
      .filter(Boolean);
  }

  function buildPlans(skills) {
    return skills.slice(0, 10).map(skill => {
      const plan = planFor(skill);
      return {skill, level: difficulty(skill), ...plan};
    });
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

    if (target.dataset.difficultySignature !== signature) {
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
    }

    addStyles();

    const existing = box.querySelector(".go-gap-plan");
    if (existing) existing.remove();

    const plans = buildPlans(skills);
    const planMarkup = plans.map((item, index) => {
      const plan = item;
      return "<div class=\"go-gap-plan-card\" data-plan-index=\"" + index + "\">" +
        "<div class=\"go-gap-plan-summary\"><span>" + escapeHtml(plan.skill) +
        " · " + escapeHtml(plan.level) + "</span><button type=\"button\" data-plan-toggle=\"" + index + "\">View plan</button></div>" +
        "<div class=\"go-gap-plan-details\">" +
        "<div class=\"go-gap-plan-row\"><strong>What to learn</strong>" + escapeHtml(plan.learn) + "</div>" +
        "<div class=\"go-gap-plan-row\"><strong>What to build</strong>" + escapeHtml(plan.build) + "</div>" +
        "<div class=\"go-gap-plan-row\"><strong>Resume evidence</strong>" + escapeHtml(plan.evidence) + "</div>" +
        "</div></div>";
    }).join("");

    const planSection = document.createElement("div");
    planSection.className = "go-gap-plan";
    planSection.innerHTML = "<div class=\"go-gap-plan-title\">🧭 How to close these gaps</div>" +
      planMarkup +
      "<div class=\"go-gap-30\"><strong>30-day approach:</strong> Start with one Easy gap, then complete a focused Medium skill project, and use the remaining time to build evidence for one Hard skill. Only add a skill to your resume after you can demonstrate it truthfully.</div>";

    const columns = box.querySelector(".jv-columns");
    if (columns) columns.insertAdjacentElement("afterend", planSection);
    else panels[1].appendChild(planSection);

    planSection.querySelectorAll("[data-plan-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        const card = button.closest(".go-gap-plan-card");
        if (!card) return;
        const open = card.classList.toggle("open");
        button.textContent = open ? "Hide plan" : "View plan";
      });
    });

    return true;
  }

  function scheduleRender() { render(); }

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
  window.addEventListener("goResume:job-match-evidence-ready", () => {
    if (render()) window.dispatchEvent(new CustomEvent("goResume:job-match-finalized"));
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();

  window.setTimeout(bind, 500);
  window.setTimeout(bind, 1500);
})();
