// Fully synthetic JD fixtures and actual Unified Evidence Engine checks.
// Prevent incorrect required/preferred priorities, negation false positives,
// and over-crediting generic "API" mentions for REST-specific skills.
// Not a benchmark of real-world job description accuracy.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const events = [];
const window = {
  addEventListener() {},
  dispatchEvent(event) { events.push(event.type); },
  resumeData: {}, latestATSResult: {}
};
class CustomEvent {
  constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
}
const ctx = vm.createContext({ window, console, CustomEvent, Date });
for (const file of ["job/job-match-requirements.js", "frontend/evidence-engine.js"]) {
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const clean = value => JSON.parse(JSON.stringify(value));
const parse = raw => clean(window.goResumeJobRequirements.parse(raw));

const jds = [
  {
    name: "required either-or options must not be counted as separate mandatory skills",
    text: "Required: Python or Java",
    required: [], preferred: [], unsupportedAlternatives: true
  },
  {
    name: "optional alternative does not contaminate independent mandatory skills",
    text: "Required: SQL; Preferred: Docker or Kubernetes",
    required: ["sql"], preferred: [], unsupportedAlternatives: true
  },
  {
    name: "at least one of several options remains unsupported",
    text: "Must have experience with Python, Java or C++",
    required: [], preferred: [], unsupportedAlternatives: true
  },
  {
    name: "and means both required, not either-or",
    text: "Required: Python and Java",
    required: ["python", "java"], preferred: []
  },
  {
    name: "neutral responsibility alternatives do not invalidate separate requirements",
    text: "Responsibilities:\\nPick React or Node.js for internal tools\\nRequired:\\nPython",
    required: ["python"], preferred: []
  },
{
  "name": "mixed required/optional conjunction",
  "text": "Python is required and Docker is optional",
  "required": [
    "python"
  ],
  "preferred": [
    "docker"
  ]
},
{
  "name": "mandatory/preferred conjunction",
  "text": "Python is mandatory and AWS is preferred",
  "required": [
    "python"
  ],
  "preferred": [
    "aws"
  ]
},
{
  "name": "required/negated conjunction",
  "text": "JavaScript is required and Kubernetes is not required",
  "required": [
    "javascript"
  ],
  "preferred": []
},
{
  "name": "inherited required with optional exception",
  "text": "Required: Python and Docker is optional",
  "required": [
    "python"
  ],
  "preferred": [
    "docker"
  ]
},
{
  "name": "preferred then mandatory conjunction",
  "text": "Python is preferred and SQL is mandatory",
  "required": [
    "sql"
  ],
  "preferred": [
    "python"
  ]
},
{
  "name": "inherited required with bare negation",
  "text": "Required: Python and not Docker",
  "required": [
    "python"
  ],
  "preferred": []
},
{
  "name": "combined required skills stay together",
  "text": "React and Node.js are required",
  "required": [
    "react",
    "node.js"
  ],
  "preferred": []
},
  {
    name: "basic required and preferred headings",
    text: "Required Skills:\n- Python\n- SQL\nPreferred Skills:\n- Docker",
    required: ["python","sql"], preferred: ["docker"]
  },
  {
    name: "inline requirement headings",
    text: "Required Skills: RESTful APIs, Google Cloud Platform\nPreferred: K8s",
    required: ["gcp","rest api"], preferred: ["kubernetes"]
  },
  {
    name: "negated requirement inside required block",
    text: "Requirements:\nPython\nDocker is not required",
    required: ["python"], preferred: []
  },
  {
    name: "contrasting clauses on the same line",
    text: "Python is required but Docker is not required",
    required: ["python"], preferred: []
  },
  {
    name: "negated mandatory wording with explicit preference",
    text: "Docker is preferred but not required\nKubernetes is optional",
    required: [], preferred: ["docker","kubernetes"]
  },
  {
    name: "not required or needed skills must not be invented",
    text: "Python is not mandatory\nNo SQL experience required\nYou do not need Docker",
    required: [], preferred: []
  },
  {
    name: "markdown heading aliases and duplicated requirements",
    text: "### **Required Skills:**\n- Node.js\n- Node.js\n### Preferred:\n- Next.js\n- Node.js",
    required: ["node.js"], preferred: ["next.js"]
  },
  {
    name: "other sections stop inherited required classification",
    text: "Required:\n- Python\nBenefits:\n- Free Docker and Kubernetes workshops\nResponsibilities:\n- Maintain AWS deployments",
    required: ["python"], preferred: []
  },
  {
    name: "unlabeled skills do not create a made-up score",
    text: "We use Python, SQL, and JavaScript to build reliable APIs.",
    required: [], preferred: []
  },
  {
    name: "degree wording alone is not a recognized technical skill",
    text: "Minimum qualifications:\nBachelor degree required\n3+ years experience",
    required: [], preferred: []
  },
  {
    name: "JavaScript should not imply Java",
    text: "Must have JavaScript, no Java required",
    required: ["javascript"], preferred: []
  },
  {
    name: "Go live is not the Go language",
    text: "Required:\nWe go live every Friday\nPython",
    required: ["python"], preferred: []
  },
  {
    name: "Go programming language counts when explicitly demanded",
    text: "Required Skills:\nGo language, Python",
    required: ["python","go"], preferred: []
  },
  {
    name: "priority conflicts are de-duplicated with required wins",
    text: "Preferred: Python, Docker\nRequired: Python",
    required: ["python"], preferred: ["docker"]
  },
  {
    name: "acronym and canonical technology aliases",
    text: "Mandatory: AWS, PostgreSQL, GCP\nNice-to-have: Kubernetes",
    required: ["postgresql","aws","gcp"], preferred: ["kubernetes"]
  },
  {
    name: "semicolon switches priority on one line",
    text: "Required: Python; Preferred: Docker",
    required: ["python"], preferred: ["docker"]
  },
  {
    name: "explicit cues following semicolon",
    text: "Python is required; Docker is optional",
    required: ["python"], preferred: ["docker"]
  },
  {
    name: "neutral section after semicolon ends requirement scope",
    text: "Required: Python; Benefits: Free Docker workshops",
    required: ["python"], preferred: []
  },
  {
    name: "comma-separated exclusions are not inherited requirements",
    text: "Required Skills: Python, not Docker; Preferred: SQL",
    required: ["python"], preferred: ["sql"]
  },
  {
    name: "mandatory after optional inline heading",
    text: "Preferred: Docker; Required: Python",
    required: ["python"], preferred: ["docker"]
  },
  {
    name: "education block ends preferred classification",
    text: "### Preferred Skills\n- Docker\n- AWS\n\n## Education and Experience\n- Understanding of data structures and algorithms\n- Bachelor's degree in CS\n\n## Additional Information\n- Kubernetes is not required",
    required: [], preferred: ["docker", "aws"]
  },
  {
    name: "complete junior full stack requirements with education and extras",
    text: "## Required Skills\n- JavaScript\n- Python\n- React\n- Node.js\n- HTML\n- CSS\n- SQL\n- Git\n- REST API\n\n## Preferred Skills\n- TypeScript\n- PostgreSQL\n- MongoDB\n- Docker\n- AWS\n- CI/CD\n- Next.js\n\n## Education and Experience\n- Understanding of data structures and algorithms\n- Bachelor's degree in Computer Science\n\n## Additional Information\n- Kubernetes is not required\n\n## What We Offer\n- Free AI and machine learning mentoring",
    required: ["javascript","python","react","node.js","html","css","sql","git","rest api"],
    preferred: ["typescript","postgresql","mongodb","docker","aws","ci/cd","next.js"]
  },
  {
    name: "neutral JD sections do not carry earlier required classification",
    text: "Required:\n- Python\n## Education and Experience\n- Exposure to machine learning\n## Additional Information\n- Docker tutorials included",
    required: ["python"], preferred: []
  }
];

let fixtureCount = 0;
for (const fixture of jds) {
  const result = parse(fixture.text);
  assert.deepEqual(result.required, fixture.required, fixture.name + " / required");
  assert.deepEqual(result.preferred, fixture.preferred, fixture.name + " / preferred");
  assert.equal(result.unsupportedAlternatives, Boolean(fixture.unsupportedAlternatives), fixture.name + " / alternative flag");
  fixtureCount++;
}

function match(resume, requiredSkills, preferredSkills = []) {
  window.resumeData = resume;
  window.goResumeEvidence.build();
  return clean(window.goResumeEvidence.matchJob({requiredSkills, preferredSkills}));
}

let result = match({
  skills: ["API design"],
  projects: [{title:"Gateway", description:"Built a generic API service"}]
}, ["rest api"]);
assert.equal(result.required.percentage, 0, "Generic API is not evidence for REST API");
assert.deepEqual(result.missingSkills, ["rest api"]);

result = match({
  skills: ["Python"],
  projects: [{title:"Gateway", description:"Designed RESTful APIs and automated tests"}]
}, ["rest api", "python"]);
assert.equal(result.required.percentage, 75,
  "RESTful APIs in a project is demonstrated, Python only listed is mentioned (50%)");
assert.equal(result.required.demonstrated, 1);
assert.equal(result.required.mentioned, 1);

result = match({
  projects: [{title:"Pipeline", description:"Deployed services on Google Cloud Platform and K8s"}]
}, ["gcp", "kubernetes"]);
assert.equal(result.required.percentage, 100, "Provider aliases get credit only from actual evidence");

result = match({summary:"Worked on cloud platforms", skills:["Cloud"]}, ["gcp"]);
assert.equal(result.required.percentage, 0, "Generic cloud experience is not proof of GCP");

assert.ok(events.includes("goResume:evidence-ready"));
console.log("GO RESUME Job Match: " + fixtureCount + " synthetic JD edge cases + 4 real evidence-engine scoring cases PASS");
