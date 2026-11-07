// Labeled, fully synthetic resume parser regression benchmark.
// This is NOT a real-world accuracy estimate. Expected fields are checked
// against the browser's actual parser/extractor code in a Node VM.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = vm.createContext({
  console,
  degreeDatabase: ["B.Tech", "Bachelor of Technology", "B.Sc", "MBA"],
  skillsDatabase: ["Python", "C++", "SQL", "Git", "Docker"]
});
for (const path of [
  "parser/parser.js",
  "parser/extractors/skills.js",
  "parser/extractors/education.js",
  "parser/extractors/experience.js",
  "parser/extractors/projects.js"
]) vm.runInContext(fs.readFileSync(path, "utf8"), context, { filename: path });

function call(name, arg) {
  context.input = arg;
  const out = vm.runInContext(name + "(input)", context);
  delete context.input;
  return JSON.parse(JSON.stringify(out));
}

const fixtures = [
  {
    name: "ampersand skills heading, dated job and education",
    text: "Example Candidate\nProfessional Summary: Backend engineer building reliable software.\nSkills & Expertise: Python, C++, SQL\nWork Experience\nExample Inc - Engineer 2024\n• Built software in 2024\nEducation\nB.Tech\nExample College\n2022\nProjects\nResume Scanner\n• Built a structured parser",
    expected: {
      summary: ["Backend engineer building reliable software."],
      skills: ["Python", "C++", "SQL"],
      companies: ["Example Inc"],
      roles: ["Engineer"],
      durations: ["2024"],
      degrees: ["B.Tech"],
      educationYears: ["2022"],
      projects: ["Resume Scanner"]
    }
  },
  {
    name: "skill labels and alternate header",
    text: "Profile | Engineering student who builds API services.\nTechnical Skills\n• Languages: Python, C++\nTools: Git, Docker\nProjects\nSynthetic API\n• Designed request validation",
    expected: {
      summary: ["Engineering student who builds API services."],
      skills: ["Python", "C++", "Git", "Docker"],
      companies: [],
      roles: [],
      durations: [],
      degrees: [],
      educationYears: [],
      projects: ["Synthetic API"]
    }
  },
  {
    name: "two dated jobs, a bullet referencing an unrelated year",
    text: "Employment History\nNew-Age Tech – Data Engineer Jun 2022 – Present\n• Delivered a migration in 2024\n• Reduced latency in the 2025 release\nOther Co - Analyst [2020 - 2022]\nBuilt reporting dashboards.\nEducation\nMBA\nExample University\n2019",
    expected: {
      summary: [],
      skills: [],
      companies: ["New-Age Tech", "Other Co"],
      roles: ["Data Engineer", "Analyst"],
      durations: ["Jun 2022 – Present", "2020 - 2022"],
      degrees: ["MBA"],
      educationYears: ["2019"],
      projects: []
    }
  },
  {
    name: "prose about experience must not invent jobs",
    text: "Summary\nExperience in analytics from 2023 helped improve reporting.\nWorked with cross-functional teams.\nAchievements\nWon a synthetic case competition",
    expected: {
      summary: ["Experience in analytics from 2023 helped improve reporting. Worked with cross-functional teams."],
      skills: [], companies: [], roles: [], durations: [],
      degrees: [], educationYears: [], projects: []
    }
  },
  {
    name: "explicit inline em dash and category separators",
    text: "Tools & Technologies — Git, Docker\nExperience\nExample Co - Analyst 2023\nImproved the 2024 dashboard rollout\nProjects\nReporting Toolkit\n• Built local reports",
    expected: {
      summary: [], skills: ["Git", "Docker"],
      companies: ["Example Co"], roles: ["Analyst"], durations: ["2023"],
      degrees: [], educationYears: [], projects: ["Reporting Toolkit"]
    }
  },
  {
    name: "two columns, geometry reconstructed before field extraction",
    items: [
      ["Summary", "Skills", 740],
      ["Backend engineer", "Python, SQL", 718],
      ["Projects", "Education", 696],
      ["Resume Scanner", "B.Tech", 674],
      ["Built a parser", "Example University", 652],
      ["", "2024", 630]
    ].flatMap(([left,right,y]) => [
      ...(left ? [{ str:left,transform:[1,0,0,1,45,y],width:110 }] : []),
      ...(right ? [{ str:right,transform:[1,0,0,1,340,y],width:95 }] : [])
    ]),
    expected: {
      summary: ["Backend engineer"], skills: ["Python", "SQL"],
      companies: [], roles: [], durations: [],
      degrees: ["B.Tech"], educationYears: ["2024"],
      projects: ["Resume Scanner"]
    }
  }
];

const fields = Object.keys(fixtures[0].expected);
const matrix = Object.fromEntries(fields.map(field => [field, { tp:0,fp:0,fn:0 }]));
for (const fixture of fixtures) {
  const text = fixture.items ? call("reconstructPdfLines", fixture.items) : fixture.text;
  const experience = call("extractExperience", text);
  const education = call("extractEducation", text);
  const summary = call("extractSummary", text);
  const actual = {
    summary: summary ? [summary] : [],
    skills: call("extractSkills", text),
    companies: experience.map(job => job.company).filter(Boolean),
    roles: experience.map(job => job.role).filter(Boolean),
    durations: experience.map(job => job.duration).filter(Boolean),
    degrees: education.map(record => record.degree).filter(Boolean),
    educationYears: education.map(record => record.year).filter(Boolean),
    projects: call("extractProjects", text).map(project => project.title)
  };
  for (const field of fields) {
    const expected = fixture.expected[field];
    const found = actual[field];
    const expectedSet = new Set(expected.map(x=>x.toLowerCase()));
    const actualSet = new Set(found.map(x=>x.toLowerCase()));
    const correct = [...expectedSet].filter(x=>actualSet.has(x)).length;
    matrix[field].tp += correct;
    matrix[field].fn += expectedSet.size-correct;
    matrix[field].fp += actualSet.size-correct;
    assert.deepEqual(found, expected, fixture.name + " / " + field);
  }
}
console.log("GO RESUME SYNTHETIC field benchmark — " + fixtures.length + " fully invented resumes");
for (const field of fields) {
  const { tp, fp, fn } = matrix[field];
  const precision = tp+fp ? (tp/(tp+fp)).toFixed(3) : "N/A";
  const recall = tp+fn ? (tp/(tp+fn)).toFixed(3) : "N/A";
  console.log(field.padEnd(17) + " precision=" + precision + " recall=" + recall + " tp=" + tp + " fp=" + fp + " fn=" + fn);
}
console.log("PASS — synthetic fixtures only, not representative field accuracy");
