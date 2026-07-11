// ============================================
// Parser Configuration
// ============================================

const PARSER = {

    SECTION_TOLERANCE: 2,

    MAX_NAME_LINES: 8,

    MIN_PHONE_DIGITS: 10,

    MAX_PHONE_DIGITS: 15

};

// ============================
// Resume parsing helpers
// ============================

// ============================================
// Resume Sections
// ============================================

const SECTION_HEADINGS = {
    summary: [
        "summary",
        "professional summary",
        "profile",
        "career objective",
        "objective",
        "about me"
    ],
    education: [
        "education",
        "educational qualifications",
        "academic qualifications",
        "academic background",
        "qualification"
    ],
    experience: [
        "experience",
        "work experience",
        "professional experience",
        "employment history",
        "internship",
        "internships"
    ],
    skills: [
        "skills",
        "technical skills",
        "core skills",
        "core competencies",
        "competencies"
    ],
    projects: [
        "projects",
        "academic projects",
        "personal projects"
    ],
    certifications: [
        "certifications",
        "certificates",
        "licenses"
    ],
    achievements: [
        "achievements",
        "awards",
        "honors"
    ],
    languages: [
        "languages",
        "language"
    ],
    interests: [
        "interests",
        "hobbies"
    ]
};

const ALL_SECTION_HEADINGS = Object.values(SECTION_HEADINGS).flat();

// PDF.js gives positioned text fragments. Rebuilding rows here retains the
// visual line structure that an ATS needs for section and record detection.
function reconstructPdfLines(items) {
    const rows = [];

    items.forEach(item => {
        const y = Math.round(item.transform[5]);
        let row = rows.find(candidate => Math.abs(candidate.y - y) <= 2);

        if (!row) {
            row = { y, items: [] };
            rows.push(row);
        }

        row.items.push({ x: item.transform[4], text: item.str });
    });

    return rows
        .sort((first, second) => second.y - first.y)
        .map(row => row.items
            .sort((first, second) => first.x - second.x)
            .map(item => item.text)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim())
        .filter(Boolean)
        .join("\n");
}

// ============================================
// Clean Resume Text
// ============================================

function cleanResumeText(text) {
    return text
        .replace(/\r/g, "")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function normalizeResumeLines(text) {
    return text
        .replace(/\r/g, "")
        .split("\n")
        .map(line => line.replace(/\s+/g, " ").trim())
        .filter(Boolean);
}

function isHeading(line, headings) {
    const normalized = line.toLowerCase().replace(/[:|]/g, "").trim();
    return headings.some(heading => normalized === heading || normalized.startsWith(`${heading} `));
}

function getSectionLines(text, sectionName) {

    const lines = normalizeResumeLines(text);

    const startIndex = lines.findIndex(line =>
        isHeading(line, SECTION_HEADINGS[sectionName])
    );

    if (startIndex === -1) return [];

    const sectionLines = [];

    // ---------- NEW ----------
    // Capture any content that appears on the same line as the heading.
    const headingLine = lines[startIndex];

    const heading = SECTION_HEADINGS[sectionName]
        .find(h => headingLine.toLowerCase().startsWith(h));

    if (heading) {

        const remaining = headingLine
            .substring(heading.length)
            .replace(/^[:\-\s]+/, "")
            .trim();

        if (remaining.length) {

            sectionLines.push(remaining);

        }

    }
    // -------------------------

    for (let index = startIndex + 1; index < lines.length; index++) {

        if (isHeading(lines[index], ALL_SECTION_HEADINGS)) {

            break;

        }

        sectionLines.push(lines[index]);

    }

    return sectionLines;

}

function uniqueRecords(records, key) {
    const seen = new Set();
    return records.filter(record => {
        const value = key(record).toLowerCase();
        if (!value || seen.has(value)) return false;
        seen.add(value);
        return true;
    });
}

// ============================
// Contact details
// ============================

function extractEmail(text) {
    const match = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    return match ? match[0] : "Email Not Found";
}

function extractName(text) {
    const lines = normalizeResumeLines(text).slice(0, 8);
    const nameLine = lines.find(line => {
        const words = line.replace(/[^A-Za-z\s.'-]/g, "").trim().split(/\s+/);
        return words.length >= 2 && words.length <= 4 &&
            words.every(word => /^[A-Z][A-Za-z.'-]*$/.test(word));
    });

    return nameLine || "Name Not Found";
}

function extractPhone(text) {
    const matches = text.match(/(\+?\d[\d\s\-()]{8,}\d)/g) || [];
    const phone = matches.find(item => {
        const digits = item.replace(/\D/g, "");
        return digits.length >= 10 && digits.length <= 15;
    });

    return phone ? phone.trim() : "Phone Not Found";
}

function extractLinkedIn(text) {
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9-_%]+/i);
    return match ? match[0] : "LinkedIn Not Found";
}

function extractGitHub(text) {
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9-]+/i);
    return match ? match[0] : "GitHub Not Found";
}

// ============================
// Professional Summary
// ============================

function extractSummary(text) {

    const summaryLines = getSectionLines(text, "summary");

    if (!summaryLines.length) {

        return "";

    }

    return summaryLines.join(" ").replace(/\s+/g, " ").trim();

}

// ============================
// Structured skills
// ============================
 function extractSkills(text) {
    const skillsSection = getSectionLines(text, "skills");
    if (!skillsSection.length) {
        return [];
    }
    const rawText = skillsSection.join(" ");
    const skills = [];
    // First extract parent-child groups like:
    // MS Office (Word, Excel, PowerPoint)
    const parentRegex = /([^,;|•]+?)\s*\(([^)]+)\)/g;
    let match;
    while ((match = parentRegex.exec(rawText)) !== null) {
        skills.push(match[1].trim());
        match[2]
            .split(",")
            .map(item => item.trim())
            .filter(Boolean)
            .forEach(item => skills.push(item));
    }
    // Remove already processed parenthesis groups
    const remaining = rawText.replace(parentRegex, "");
    remaining
        .split(/[,;|•]+/)
        .map(skill => skill.trim())
        .filter(Boolean)
        .forEach(skill => skills.push(skill));

    return [...new Set(skills)];
}

// ============================
// Structured education
// ============================

function findDegree(text) {
    return [...degreeDatabase]
        .sort((first, second) => second.length - first.length)
        .find(degree => new RegExp(degree.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(text)) || "";
}

function extractYear(text) {
    const years = text.match(/\b(?:19|20)\d{2}\b/g);
    return years ? years[years.length - 1] : "";
}

function extractCgpa(text) {
    const match = text.match(/(?:cgpa|gpa|percentage|percent)\s*[:\-]?\s*(\d+(?:\.\d+)?\s*%?)/i);
    return match ? match[1].replace(/\s/g, "") : "";
}

function extractEducation(text) {
    const lines = getSectionLines(text, "education");
    const records = [];

    lines.forEach((line, index) => {
        const degree = findDegree(line);
        if (!degree) return;

        // A degree line and its surrounding lines usually make one visual education record.
        const context = lines.slice(Math.max(0, index - 1), Math.min(lines.length, index + 3));
        const combined = context.join(" | ");
        const institutionLines = context.filter(item =>
            /(university|college|institute|school|academy|polytechnic)/i.test(item)
        );
        const college = institutionLines.find(item => /college|institute|school|academy|polytechnic/i.test(item)) || "";
        const university = institutionLines.find(item => /university/i.test(item)) || "";

        records.push({
            degree,
            college: college.replace(degree, "").trim(),
            university: university.replace(degree, "").trim(),
            cgpa: extractCgpa(combined),
            year: extractYear(combined)
        });
    });

    return uniqueRecords(records, record => `${record.degree}|${record.college}|${record.university}|${record.year}`);
}

// ============================
// Structured experience
// ============================

function extractDuration(text) {
    const month = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
    const monthYearRange = new RegExp(`\\b${month}\\s*\\d{4}\\s*(?:-|–|—|to)\\s*(?:${month}\\s*\\d{4}|present|current)`, "i");
    const yearRange = /\b(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:(?:19|20)\d{2}|present|current)\b/i;
    const match = text.match(monthYearRange) || text.match(yearRange);
    return match ? match[0].replace(/\s+/g, " ").trim() : "";
}

function cleanRecordValue(value) {
    return value.replace(/\s+/g, " ").replace(/^[|,\-–—\s]+|[|,\-–—\s]+$/g, "").trim();
}

function parseExperienceHeader(lines, durationIndex) {
    const candidates = lines.slice(Math.max(0, durationIndex - 2), durationIndex + 2);
    const header = candidates.find(line => /\b(?:at|@)\b/i.test(line)) || candidates.join(" | ");
    const explicit = header.match(/(.+?)\s+(?:at|@)\s+(.+?)(?:\s*[|,\-–—]\s*|$)/i);

    if (explicit) {
        return { role: cleanRecordValue(explicit[1]), company: cleanRecordValue(explicit[2]) };
    }

    const parts = header
        .replace(extractDuration(header), "")
        .split(/\s*[|•]\s*|\s{2,}/)
        .map(cleanRecordValue)
        .filter(Boolean);

    return {
        role: parts[0] || "",
        company: parts[1] || ""
    };
}
 
function parseExperienceLine(line) {
    const duration = extractDuration(line);
    const cleanLine = line.replace(duration, "").trim();
    const separators = [" – ", " - ", "|", "@", " at "];
    for (const separator of separators) {
        if (cleanLine.includes(separator)) {
            const parts = cleanLine
                .split(separator)
                .map(part => part.trim())
                .filter(Boolean);
            if (parts.length >= 2) {
                return {
                    company: parts[0],
                    role: parts[1],
                    duration
                };
            }
        }
    }
    return null;
}

// ============================
// Experience Header Detection
// ============================

function isBulletPoint(line) {

    return /^[•\-*o]\s+/i.test(line.trim());

}

function looksLikeExperienceHeader(line) {
    const clean = line.trim();
    if (!clean) return false;
    if (isBulletPoint(clean)) return false;
    if (clean.length > 120) return false;
    if (!extractDuration(clean)) return false;
    const actionVerbs = [
        "developed",
        "built",
        "created",
        "conducted",
        "managed",
        "implemented",
        "designed",
        "researched",
        "led",
        "worked",
        "assisted"
    ];
    const firstWord = clean.split(/\s+/)[0].toLowerCase();
    if (actionVerbs.includes(firstWord)) {
        return false;
    }
    return true;
}

function extractExperience(text) {
    const lines = getSectionLines(text, "experience");
    if (!lines.length) {
        return [];
    }
    const jobs = [];
    let currentJob = null;
    lines.forEach(line => {
        const clean = line.trim();
        if (!clean) return;
        // ---------- New Job ----------
        if (looksLikeExperienceHeader(clean)) {
            if (currentJob) {
                currentJob.description =
                    currentJob.description.trim();
                jobs.push(currentJob);
            }
            const duration = extractDuration(clean);
            const header = clean.replace(duration, "").trim();
            const parts = header
                .split(/–|-|\||@|\bat\b/i)
                .map(part => part.trim())
                .filter(Boolean);
            currentJob = {
                company: parts[0] || "",
                role: parts[1] || "",
                duration,
                description: ""
            };
        }
         // ---------- Description ----------
        else if (currentJob) {
            currentJob.description += clean + " ";
        }
    });
    if (currentJob) {
        currentJob.description =
            currentJob.description.trim();
        jobs.push(currentJob);
    }
    return jobs;
}

// ============================
// Project Technologies
// ============================
function extractTechnologies(text) {
    const technologies = [];
    skillsDatabase.forEach(skill => {
        const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`\\b${escaped}\\b`, "i").test(text)) {
            technologies.push(skill);
        }
    });
    return [...new Set(technologies)];
}
// ============================
// Structured Projects
// ============================
function extractProjects(text) {
    const lines = getSectionLines(text, "projects");
    if (!lines.length) {
        return [];
    }
    const projects = [];
    let currentProject = null;
    lines.forEach(line => {
        const cleanLine = line.trim();
        if (!cleanLine) return;
        const isPossibleTitle =
            cleanLine.length < 80 &&
            !cleanLine.startsWith("•") &&
            !cleanLine.startsWith("-") &&
            !cleanLine.toLowerCase().startsWith("technologies") &&
            !cleanLine.endsWith(".") &&
            cleanLine.split(" ").length <= 8;
        if (isPossibleTitle) {
            if (currentProject) {
                currentProject.description =
                    currentProject.description.trim();
                currentProject.technologies =
                    extractTechnologies(currentProject.description);
                projects.push(currentProject);
            }
            currentProject = {
                title: cleanLine,
                description: "",
                technologies: []
            };
        }
         else if (currentProject) {
            currentProject.description += cleanLine + " ";
        }
    });
    if (currentProject) {
        currentProject.description =
            currentProject.description.trim();
        currentProject.technologies =
            extractTechnologies(currentProject.description);
        projects.push(currentProject);
    }
    return projects;
}

// ============================
// Structured Certifications
// ============================
function extractCertifications(text) {
    const lines = getSectionLines(text, "certifications");
    if (!lines.length) {
        return [];
    }
    const certifications = [];
    lines.forEach(line => {
        const cleanLine = line
            .replace(/^[•\-*]\s*/, "")
            .replace(/\s+/g, " ")
            .trim();
        if (cleanLine.length > 2) {
            certifications.push(cleanLine);
        }
    });
    return [...new Set(certifications)];
}

// ============================
// Structured Languages
// ============================
function extractLanguages(text) {
    const lines = getSectionLines(text, "languages");
    if (!lines.length) {
        return [];
    }
    const languages = lines
        .join(",")
        .split(/[,;|•]+/)
        .map(language => language.trim())
        .filter(Boolean);
    return [...new Set(languages)];
}

// ============================
// Structured Achievements
// ============================
function extractAchievements(text) {
    const lines = getSectionLines(text, "achievements");
    if (!lines.length) {
        return [];
    }
    return lines
        .map(line =>
            line.replace(/^[•\-*]\s*/, "").trim()
        )
        .filter(Boolean);
}

// ============================
// Structured Interests
// ============================

function extractInterests(text) {
    const lines = getSectionLines(text, "interests");
    if (!lines.length) {
        return [];
    }
    return lines
        .join(",")
        .split(/[,;|•]+/)
        .map(item => item.trim())
        .filter(Boolean);
}
// ============================================
// Parser State
// ============================================

const ParserState = {

    originalText: "",

    cleanedText: "",

    lines: [],

    sections: {}

};
// ============================================
// Initialize Parser
// ============================================

function initializeParser(text) {

    ParserState.originalText = text;

    ParserState.cleanedText = cleanResumeText(text);

    ParserState.lines = normalizeResumeLines(ParserState.cleanedText);

    ParserState.sections = {};

}