// GO RESUME — canonical, conservative JD skill requirements parser.
// Only explicitly required/preferred skills are scored. Negated requirements,
// benefits, and responsibilities never silently become mandatory skills.
(function () {
  "use strict";
  const KNOWN = [
    "javascript","typescript","python","java","c++","c#","go","rust","php","react","next.js",
    "node.js","express","fastapi","django","spring","sql","mongodb","postgresql","mysql",
    "aws","azure","gcp","docker","kubernetes","git","github","rest api","graphql",
    "pytorch","tensorflow","scikit-learn","pandas","numpy","figma","html","css",
    "tailwind","machine learning","deep learning","data structures","algorithms",
    "generative ai","llm","rag","testing","linux","ci/cd"
  ];
  const ALIASES = {
    javascript:["javascript","js","ecmascript"],
    typescript:["typescript","ts"],
    react:["react","reactjs","react.js"],
    "next.js":["next.js","nextjs","next js"],
    "node.js":["node.js","nodejs","node js"],
    "c++":["c++","cpp"],
    "c#":["c#","c sharp"],
    go:["golang","go language","go programming","go"],
    "rest api":["rest api","rest apis","restful api","restful apis"],
    "data structures":["data structures","data structure","dsa"],
    algorithms:["algorithms","algorithm","dsa"],
    "machine learning":["machine learning","machine-learning","ml"],
    "generative ai":["generative ai","generative artificial intelligence"],
    llm:["llm","llms","large language model","large language models"],
    rag:["rag","retrieval augmented generation","retrieval-augmented generation"],
    "ci/cd":["ci/cd","cicd","continuous integration","continuous delivery","github actions","jenkins"],
    gcp:["gcp","google cloud","google cloud platform"],
    aws:["aws","amazon web services"],
    azure:["azure","microsoft azure"],
    postgresql:["postgresql","postgres"],
    mongodb:["mongodb","mongo db"],
    kubernetes:["kubernetes","k8s"],
    "scikit-learn":["scikit-learn","scikit learn","sklearn"]
  };
  const normalize = value => String(value || "").toLowerCase()
    .replace(/[^a-z0-9+#/]+/g," ").replace(/\s+/g," ").trim();

  function contains(source, skill) {
    const raw = String(source || "");
    const normalized = " " + normalize(raw) + " ";
    const aliases = ALIASES[skill] || [skill];
    return aliases.some(alias => {
      if (alias === "js") {
        // JS is a standalone abbreviation, not the .js suffix of Node.js,
        // Next.js, or a JavaScript filename.
        return /(^|[^a-z0-9.])js([^a-z0-9]|$)/i.test(raw);
      }
      if (alias === "go") {
        // "go live" and "go to" are ordinary verbs, not the Go language.
        return /(?:^|[\s,;:/])go(?:\s*(?:,|;|\/|$)|\s+(?:and|developer|engineer|language|programmer|backend|microservices|applications|services|experience|skills|projects))/i.test(raw);
      }
      const needle = normalize(alias);
      return Boolean(needle) && normalized.includes(" " + needle + " ");
    });
  }

  function headingMode(value) {
    const heading = String(value || "").replace(/^\s*#{1,6}\s*/,"")
      .replace(/^[•*–—-]\s*/,"")
      .replace(/^\s*\d+[.)]\s*/,"")
      .replace(/^\*+|\*+$/g,"").replace(/^_+|_+$/g,"")
      .replace(/[:：]\s*$/,"").trim().toLowerCase();
    if (/^(?:required|requirements|required qualifications|required skills|required experience|must have|mandatory|minimum qualifications|minimum requirements|essential skills|essential qualifications)$/i.test(heading))
      return "required";
    if (/^(?:preferred|preferred qualifications|preferred skills|nice to have|nice-to-have|bonus|bonus skills|plus|optional|desired qualifications|desirable skills)$/i.test(heading))
      return "preferred";
    if (/^(?:responsibilities|responsibility|what you.?ll do|what you will do|key responsibilities|duties|role responsibilities|about the role|job description|about us|about the company|company overview|benefits|what we offer|perks|our culture|overview|education(?:\s*(?:and|&|\/)\s*experience)?|education(?:al)?\s+(?:background|qualifications)|additional information|other information|other requirements|eligibility|compensation|salary|job type|location)$/i.test(heading))
      return "neutral";
    return null;
  }

  // Split mixed-priority conjunctions only when both sides contain a skill
  // and the second part has its own priority/negation cue. Keep "React and
  // Node.js are required" together when there is no prior explicit cue.
  function splitPriorityConjunctions(text, inheritedMode) {
    const result = [];
    let rest = text;
    const cue = /\b(?:required|mandatory|essential|must[\s-]+have|must know|preferred|optional|desirable|nice[\s-]+to[\s-]+have|bonus|necessary|needed)\b/i;
    for (let pass = 0; pass < 10; pass++) {
      let changed = false;
      for (const match of rest.matchAll(/\s+and\s+/gi)) {
        const before = rest.slice(0, match.index).trim();
        const after = rest.slice(match.index + match[0].length).trim();
        const next = after.split(/\s+and\s+|,\s*(?=(?:no|not|except|excluding|without)\b)/i)[0];
        const leftPriority = inheritedMode !== "neutral" || cue.test(before);
        const rightPriority = cue.test(next) || /^(?:not|no|except|excluding|without)\b/i.test(next);
        if (!leftPriority || !rightPriority) continue;
        if (!KNOWN.some(skill => contains(before, skill)) ||
            !KNOWN.some(skill => contains(next, skill))) continue;
        result.push(before);
        rest = after;
        changed = true;
        break;
      }
      if (!changed) break;
    }
    result.push(rest);
    return result.filter(Boolean);
  }

  function parse(raw) {
    const required = [], preferred = [];
    let unsupportedAlternatives = false;
    let mode = "neutral";
    for (const sourceLine of String(raw || "").split(/\r?\n/)) {
      let line = sourceLine.trim().replace(/^\s*#{1,6}\s*/,"")
        .replace(/^[•*–—-]\s*/,"").replace(/^\s*\d+[.)]\s*/,"")
        .replace(/^\*+|\*+$/g,"").trim();
      if (!line) continue;
      const wholeHeading = headingMode(line);
      if (wholeHeading) { mode = wholeHeading; continue; }

      const inline = line.match(/^([^:：]{1,65})[:：]\s*(.+)$/);
      const inlineMode = inline && headingMode(inline[1]);
      if (inlineMode) {
        mode = inlineMode;
        line = inline[2];
        if (mode === "neutral") continue;
      }

      // A semicolon may introduce a different inline priority:
      // "Required: Python; Preferred: Docker". Apply headings per segment,
      // rather than assigning the whole line its first priority.
      for (const segment of line.split(/\s*;\s*/)) {
        let piece = segment.trim();
        if (!piece) continue;
        const nested = piece.match(/^([^:：]{1,65})[:：]\s*(.+)$/);
        const nestedMode = nested && headingMode(nested[1]);
        if (nestedMode) {
          mode = nestedMode;
          piece = nested[2];
          if (mode === "neutral") continue;
        }
        // A negated exception after a comma cannot inherit "required".
        // A bare "not Docker" is not a Docker requirement.
        for (const clause of piece.split(/\s+(?:but|whereas|however)\s+|,\s*(?=(?:no|not|except|excluding|without)\b|[^,]{1,50}\b(?:required|preferred|optional|mandatory)\b)/i).flatMap(part => splitPriorityConjunctions(part, mode))) {
          if (/^\s*(?:not|except|excluding|without)\b/i.test(clause)) continue;
          const negativeRequired = /\b(?:not|never)\s+(?:strictly\s+)?(?:required|mandatory|necessary|needed)\b|\bno\b.{0,45}\b(?:required|needed|necessary)\b|\b(?:do not|don't)\s+need\b/i.test(clause);
          const negativePreferred = /\bnot\s+(?:preferred|optional|a bonus)\b/i.test(clause);
          const requiredCue = /\b(?:required|must[\s-]+have|mandatory|essential|minimum qualifications|requires?|must know)\b/i.test(clause);
          const preferredCue = /\b(?:preferred|nice[\s-]+to[\s-]+have|bonus|optional|desirable|would be a plus)\b/i.test(clause);
          const chosen = negativeRequired
            ? (preferredCue && !negativePreferred ? "preferred" : "neutral")
            : requiredCue ? "required"
            : preferredCue && !negativePreferred ? "preferred"
            : mode;
          if (chosen !== "required" && chosen !== "preferred") continue;
          // "Python or Java" is one either/or requirement, not two mandatory
          // skills. Until the scoring model supports groups, fail closed.
          // Never quietly lower a match score by requiring every option.
          const choices = clause.split(/\s+(?:or|and\/or)\s+/i);
          if (choices.length > 1 &&
              KNOWN.some(skill => contains(choices[0], skill)) &&
              KNOWN.some(skill => contains(choices.slice(1).join(" "), skill))) {
            unsupportedAlternatives = true;
            continue;
          }
          const destination = chosen === "required" ? required : preferred;
          for (const skill of KNOWN) if (contains(clause,skill)) destination.push(skill);
        }
      }
    }
    const uniqueRequired = [...new Set(required)];
    return {
      required: uniqueRequired,
      preferred: [...new Set(preferred)].filter(skill => !uniqueRequired.includes(skill)),
      unsupportedAlternatives
    };
  }

  window.goResumeJobRequirements = Object.freeze({
    parse, contains, knownSkills: Object.freeze([...KNOWN])
  });
})();
