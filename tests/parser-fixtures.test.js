// Golden, synthetic parser fixtures; no personal resume data or external services.
// Exercise the browser's real parser and extractor scripts with Node's VM.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const context = vm.createContext({
  console,
  degreeDatabase: ["B.Tech", "Bachelor of Technology", "B.Sc", "MBA"],
  skillsDatabase: ["Python", "C++", "SQL"]
});
for (const file of [
  "parser/parser.js",
  "parser/extractors/skills.js",
  "parser/extractors/education.js",
  "parser/extractors/experience.js",
  "parser/extractors/projects.js"
]) {
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const call = (functionName, ...args) => {
  context.__args = args;
  const value = vm.runInContext(functionName + "(...__args)", context);
  delete context.__args;
  return JSON.parse(JSON.stringify(value));
};
const cases = [
  {
    label: "inline technical heading preserves case and punctuation",
    text: "Alex Doe\nTechnical Skills: Python, C++, Node.js, React.js\nEducation\nB.Tech\nSample University",
    section: "skills", expected: ["Python, C++, Node.js, React.js"],
    skills: ["Python", "C++", "Node.js", "React.js"]
  },
  {
    label: "inline summary with punctuation remains readable",
    text: "Professional Summary: Backend engineer; builds reliable APIs.\nSkills: SQL, Python\nProjects\nExample Service",
    section: "summary", expected: ["Backend engineer; builds reliable APIs."]
  },
  {
    label: "dash-delimited skill heading",
    text: "Skills - Git, Docker, TypeScript\nProjects\nTest Platform",
    section: "skills", expected: ["Git, Docker, TypeScript"],
    skills: ["Git", "Docker", "TypeScript"]
  },
  {
    label: "pipe-delimited heading",
    text: "Core Competencies | Leadership, Planning, Communication\nWork Experience\nExample Inc - Analyst 2025",
    section: "skills", expected: ["Leadership, Planning, Communication"]
  },
  {
    label: "multiline and category-labeled skills",
    text: "Skills\nLanguages: Python, C++\nFrameworks & Backend: Express, Django\nTools: Git, Docker\nEducation\nB.Sc\nExample College",
    section: "skills",
    expected: ["Languages: Python, C++", "Frameworks & Backend: Express, Django", "Tools: Git, Docker"]
  },
  {
    label: "no skills section must not infer any",
    text: "Summary\nI have experience in development and mentoring students.\nProjects\nMentoring Platform",
    section: "skills", expected: [], skills: []
  },
  {
    label: "experience wording inside summary not treated as a heading",
    text: "Summary\nExperience in Python-based infrastructure projects.\nWorked on scalable systems.\nEducation\nB.Sc",
    section: "summary",
    expected: ["Experience in Python-based infrastructure projects.", "Worked on scalable systems."]
  },
  {
    label: "common alternate title for experience",
    text: "Employment History\nExample Co – Data Analyst 2023\nBuilt a sales dashboard.\nProjects\nSample Tool",
    section: "experience",
    expected: ["Example Co – Data Analyst 2023", "Built a sales dashboard."]
  },
  {
    label: "adjacent section headers stop extraction",
    text: "Projects\nOne Project\n• Built a parser\nCertificates\nGoogle Cloud Foundations\nAchievements\nWon contest",
    section: "projects", expected: ["One Project", "• Built a parser"]
  },
  {
    label: "nested achievements headings stay in parent section",
    text: "Achievements\nPersonal Awards & Achievements\nWon an award\nTeam Awards & Achievements\nLed winning team\nEducation\nB.Sc",
    section: "achievements",
    expected: ["Personal Awards & Achievements", "Won an award", "Team Awards & Achievements", "Led winning team"]
  },
  {
    label: "nontechnical skills count as explicit evidence",
    text: "Key Skills: Team Management, Communication, Client Relations\nExperience\nExample Co – Consultant 2024",
    section: "skills", expected: ["Team Management, Communication, Client Relations"],
    skills: ["Team Management", "Communication", "Client Relations"]
  },
  {
    label: "ampersand alias with inline technical skills",
    text: "Skills & Expertise: Python, C++, SQL\nEducation\nB.Tech",
    section: "skills", expected: ["Python, C++, SQL"], skills: ["Python", "C++", "SQL"]
  },
  {
    label: "inline technologies heading uses an em dash",
    text: "Tools & Technologies — Git, Docker, Kubernetes\nProjects\nExample Service",
    section: "skills", expected: ["Git, Docker, Kubernetes"],
    skills: ["Git", "Docker", "Kubernetes"]
  },
  {
    label: "bulleted section heading keeps the inline value",
    text: "• Technical Skills: JavaScript, TypeScript\nEducation\nB.Sc",
    section: "skills", expected: ["JavaScript, TypeScript"],
    skills: ["JavaScript", "TypeScript"]
  },
  {
    label: "bulleted skill category names are stripped, not counted as skills",
    text: "Skills\n• Languages: Python, C++\nTools: Git, Docker\n– Cloud Platforms: AWS, Azure\nEducation\nB.Tech",
    section: "skills",
    expected: ["• Languages: Python, C++", "Tools: Git, Docker", "– Cloud Platforms: AWS, Azure"],
    skills: ["Python", "C++", "Git", "Docker", "AWS", "Azure"]
  },
  {
    label: "same-line heading doesn't swallow next section",
    text: "Education: B.Tech\nSkills: Python, SQL\nProjects: Backend API\nSummary: Developer",
    section: "skills", expected: ["Python, SQL"], skills: ["Python", "SQL"]
  }
];
let n = 0;
for (const fixture of cases) {
  const actual = call("getSectionLines", fixture.text, fixture.section);
  assert.deepEqual(actual, fixture.expected, fixture.label + " section lines");
  if (fixture.skills) {
    const parsed = call("extractSkills", fixture.text);
    assert.deepEqual(parsed, fixture.skills, fixture.label + " skill extraction");
  }
  n++;
}
assert.equal(call("extractSummary", "Summary: Engineer building Python, C++ and SQL services.\nSkills\nSQL"),
  "Engineer building Python, C++ and SQL services.", "inline summary keeps skill punctuation");
const education = call("extractEducation", "Education\nBachelor of Technology\nExample University\n2024\nSkills: Python");
assert.equal(education.length, 1);
assert.equal(education[0].degree, "Bachelor of Technology");

assert.equal(call("findDegree", "Mumbai University"), "",
  "MBA is not a substring match inside Mumbai");
assert.equal(call("findDegree", "Bangalore College"), "",
  "BA is not a substring match inside Bangalore");
assert.equal(call("findDegree", "Diplomacy and Public Policy"), "",
  "Diploma is not a substring match inside diplomacy");
assert.equal(call("findDegree", "MBA (Finance)"), "MBA",
  "standalone MBA remains recognized");
assert.equal(call("findDegree", "B.Tech - Mumbai University"), "B.Tech",
  "punctuated full degree names remain recognized");
const namedUniversity = call("extractEducation",
  "Education\\nB.Tech\\nMumbai University\\n2024\\nProjects\\nTest Dashboard".replace(/\\n/g, "\n"));
assert.equal(namedUniversity.length, 1,
  "institution name must not fabricate a second MBA record");
assert.equal(namedUniversity[0].degree, "B.Tech");
assert.equal(namedUniversity[0].university, "Mumbai University");
assert.deepEqual(call("extractEducation",
  "Education\\nMumbai University\\nBangalore College\\nProjects\\nTest Dashboard".replace(/\\n/g, "\n")), [],
  "institution names alone must not create education entries");

const projects = call("extractProjects", "Projects\nResume Scanner\n• Parsed structured resume headings\n• Verified projects against GitHub\nSkills: Python");
assert.equal(projects.length, 1);
assert.equal(projects[0].title, "Resume Scanner");
assert.equal(projects[0].highlights.length, 2);
const lowercaseProject = call("extractProjects",
  "Projects\nonline voting system\n• Built secure ballots\nSkills\nPython");
assert.equal(lowercaseProject.length, 1, "lowercase o-prefixed project titles are not hollow-circle bullets");
assert.equal(lowercaseProject[0].title, "online voting system");
assert.match(lowercaseProject[0].description, /Built secure ballots/);
const numberedProjects = call("extractProjects",
  "Projects\n1. Budget Tracker\n• Designed reports\n2. Online Interview Coach\n" +
  "• Built a practice app\nProject 3: API Monitor\n• Added alerts\nEducation\nB.Tech");
assert.deepEqual(numberedProjects.map(project => project.title),
  ["Budget Tracker", "Online Interview Coach", "API Monitor"],
  "explicit project numbering starts new entries after bullets");
assert.equal(numberedProjects[0].highlights.length, 1);
assert.match(numberedProjects[1].description, /practice app/);
assert.match(numberedProjects[2].description, /alerts/);

const experience = call("extractExperience", "Work Experience\nExample Inc - Engineer 2024\nBuilt dashboards\nEducation\nB.Tech");
assert.equal(experience.length, 1);
assert.match(experience[0].description, /Built dashboards/);

// A dated achievement bullet is evidence about the same job, not another job.
const datedBullet = call("extractExperience",
  "Work Experience\nExample Inc - Engineer Jun 2022 – Present\n• Improved reliability in 2024\n• Deployed a 2025 release\nOther Co – Analyst [2020 – 2022]\nMaintained dashboards in 2021.\nEducation\nB.Tech");
assert.equal(datedBullet.length, 2, "years in bullets do not create fake employers");
assert.equal(datedBullet[0].company, "Example Inc");
assert.equal(datedBullet[0].role, "Engineer");
assert.equal(datedBullet[0].duration, "Jun 2022 – Present");
assert.match(datedBullet[0].description, /Improved reliability in 2024/);
assert.match(datedBullet[0].description, /Deployed a 2025 release/);
assert.equal(datedBullet[1].company, "Other Co");
assert.equal(datedBullet[1].role, "Analyst");
assert.equal(datedBullet[1].duration, "2020 – 2022");
assert.match(datedBullet[1].description, /2021/);
const hyphenatedCompany = call("extractExperience",
  "Employment History\nNew-Age Tech - Data Engineer 2023\nBuilt reliable systems\nSkills\nPython");
assert.equal(hyphenatedCompany[0].company, "New-Age Tech", "hyphenated company is not split");
assert.equal(hyphenatedCompany[0].role, "Data Engineer");
assert.equal(hyphenatedCompany[0].duration, "2023");
const yearInSentence = call("extractExperience",
  "Experience\nExample Co - Analyst 2023\nImproved the 2024 dashboard rollout\nEducation\nB.Sc");
assert.equal(yearInSentence.length, 1, "dates in prose do not create new jobs");
assert.match(yearInSentence[0].description, /2024 dashboard/);

// Synthetic role-first layouts that previously disappeared from Work Experience.
// Source text is wholly invented; no real person's resume is in this repository.
const roleFirstExperience = call("extractExperience",
  "Professional Experience\nFreelance Platform Engineer 2025 – Present\nIndependent Practice\n" +
  "• Delivered five cloud tools in 2026\n" +
  "AI Research Intern Mar 2026 – Jun 2026 Example Labs\n" +
  "• Designed search pipelines for internal users\n" +
  "Education\nB.Tech");
assert.equal(roleFirstExperience.length, 2, "both roles are extracted, not discarded");
assert.deepEqual(roleFirstExperience.map(({company,role,duration}) => ({company,role,duration})), [
  {company:"Independent Practice",role:"Freelance Platform Engineer",duration:"2025 – Present"},
  {company:"Example Labs",role:"AI Research Intern",duration:"Mar 2026 – Jun 2026"}
]);
assert.match(roleFirstExperience[0].description, /cloud tools in 2026/);
assert.match(roleFirstExperience[1].description, /search pipelines/);

const atCompany = call("extractExperience",
  "Employment History\nSoftware Developer at Example Studio 2023 – 2025\n• Built apps\n" +
  "QA Engineer - Sample Corp 2025 – Present\n• Wrote checks\nEducation\nB.Sc");
assert.equal(atCompany.length, 2);
assert.equal(atCompany[0].company, "Example Studio");
assert.equal(atCompany[0].role, "Software Developer");
assert.equal(atCompany[1].company, "Sample Corp");
assert.equal(atCompany[1].role, "QA Engineer");
assert.deepEqual(call("extractExperience",
  "Experience\nSoftware Engineer 2025 – Present\n• Built applications\nEducation\nB.Sc"), [],
  "a role with no named employer is not assigned a made-up company");
assert.deepEqual(call("extractExperience",
  "Experience\nTraining and projects in 2024\nEducation\nB.Sc"), [],
  "narrative dates must not be treated as job headers");

// Geometric PDF.js text items should be ordered by descending Y, then X.
const positioned = [
  { str: "Python, SQL", transform: [1,0,0,1,120,650] },
  { str: "Skills:", transform: [1,0,0,1,30,650] },
  { str: "Projects", transform: [1,0,0,1,30,630] }
];
assert.equal(call("reconstructPdfLines", positioned), "Skills: Python, SQL\nProjects");

// Two independent columns must read top-to-bottom per column, not alternate
// row-by-row (which corrupts section boundaries when headings share a Y).
const twoColumns = [
  ["Summary", "Skills", 740],
  ["Backend developer", "Python, SQL", 718],
  ["Projects", "Education", 696],
  ["Resume Scanner", "B.Tech", 674],
  ["Built a parser", "Example University", 652]
].flatMap(([left,right,y]) => [
  { str: right, transform: [1,0,0,1,340,y], width: 90 },
  { str: left, transform: [1,0,0,1,40,y], width: 110 }
]);
const columnText = call("reconstructPdfLines", twoColumns);
assert.equal(columnText,
  "Summary\nBackend developer\nProjects\nResume Scanner\nBuilt a parser\nSkills\nPython, SQL\nEducation\nB.Tech\nExample University");
assert.deepEqual(call("extractSkills", columnText), ["Python","SQL"]);
const pdfJsSpacerItems = [740,718,696,674,652].map(y => ({
  str: " ", width: 190, transform: [1,0,0,1,150,y]
}));
assert.equal(call("reconstructPdfLines", [...twoColumns, ...pdfJsSpacerItems]), columnText,
  "PDF.js-generated whitespace spanning the gutter must not merge columns");

// A single right-aligned date must not cause a column split.
const oneColumn = [
  { str: "Work Experience", transform: [1,0,0,1,40,750], width: 120 },
  { str: "2024", transform: [1,0,0,1,340,750], width: 30 },
  { str: "Example Inc", transform: [1,0,0,1,40,728], width: 80 },
  { str: "Built dashboards", transform: [1,0,0,1,40,706], width: 130 }
];
assert.equal(call("reconstructPdfLines", oneColumn),
  "Work Experience 2024\nExample Inc\nBuilt dashboards",
  "isolated right-aligned date remains in the same reading order");

console.log("GO RESUME synthetic parser fixtures: " + n + " cases, plus education/projects/experience/two-column PDF geometry PASS");
