// ============================================
// Parser Configuration
// ============================================

const PARSER = {
    SECTION_TOLERANCE: 2,
    MAX_NAME_LINES: 8,
    MIN_PHONE_DIGITS: 10,
    MAX_PHONE_DIGITS: 15
};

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

// ============================================
// PDF.js line reconstruction
// ============================================

function reconstructPdfLines(items) {
    const rows = [];

    items.forEach(item => {
        const y = Math.round(item.transform[5]);
        let row = rows.find(candidate => Math.abs(candidate.y - y) <= PARSER.SECTION_TOLERANCE);

        if (!row) {
            row = { y, items: [] };
            rows.push(row);
        }

        row.items.push({
            x: item.transform[4],
            text: item.str
        });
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

function normalizeHeading(line) {
    return line
        .toLowerCase()
        .replace(/[:|•\-_=]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

// ============================================
// Heading Detection
// ============================================

function isHeading(line, headings) {
    const original = line.toLowerCase().trim();
    const normalized = normalizeHeading(line);

    return headings.some(heading => {
        const h = heading.toLowerCase().trim();

        // Exact heading: "Skills"
        if (normalized === h) {
            return true;
        }

        // Heading followed by a real separator:
        // "Skills:", "Skills-", "Skills |"
        if (
            original.startsWith(h + ":") ||
            original.startsWith(h + "-") ||
            original.startsWith(h + "|") ||
            original.startsWith(h + "—") ||
            original.startsWith(h + "–")
        ) {
            return true;
        }

        return false;
    });
}

// ============================================
// Section Extraction
// ============================================

function getSectionLines(text, sectionName) {
    const lines = normalizeResumeLines(text);
    const headings = SECTION_HEADINGS[sectionName];

    if (!headings) return [];

    let startIndex = -1;

    for (let i = 0; i < lines.length; i++) {
        if (isHeading(lines[i], headings)) {
            startIndex = i;
            break;
        }
    }

    if (startIndex === -1) {
        return [];
    }

    const sectionLines = [];
    const headingLine = lines[startIndex];

    const matchedHeading = headings.find(h => {
        const normalizedLine = normalizeHeading(headingLine);
        const normalizedHeading = normalizeHeading(h);
        return normalizedLine === normalizedHeading ||
            normalizedLine.startsWith(normalizedHeading + " ");
    });

    // Capture content that appears on the same line as the heading.
    if (matchedHeading) {
        const remaining = headingLine
            .substring(matchedHeading.length)
            .replace(/^[:\-\s|•]+/, "")
            .trim();

        if (remaining.length) {
            sectionLines.push(remaining);
        }
    }

    for (let i = startIndex + 1; i < lines.length; i++) {
        const currentLine = lines[i].trim();

        // These are category labels inside Technical Skills,
        // not top-level resume sections.
        if (
            sectionName === "skills" &&
            /^(languages|frameworks\s*&\s*backend|frameworks\s+and\s+backend|ai\s*&\s*machine\s+learning|ai\s+and\s+machine\s+learning|libraries|databases\s*&\s*deployment|databases\s+and\s+deployment|relevant\s+coursework|coursework)\s*:/i.test(currentLine)
        ) {
            sectionLines.push(currentLine);
            continue;
        }

        // Stop only at a genuine top-level section heading.
        if (isHeading(currentLine, ALL_SECTION_HEADINGS)) {
            break;
        }

        sectionLines.push(currentLine);
    }

    return sectionLines.filter(line => line.trim().length);
}

// ============================================
// Utility
// ============================================

function uniqueRecords(records, key) {
    const seen = new Set();

    return records.filter(record => {
        const value = key(record).toLowerCase();

        if (!value || seen.has(value)) {
            return false;
        }

        seen.add(value);
        return true;
    });
}

// ============================================
// Professional Summary
// ============================================

function extractSummary(text) {
    const summaryLines = getSectionLines(text, "summary");

    if (!summaryLines.length) {
        return "";
    }

    return summaryLines
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
}

// ============================================
// Project Technologies
// ============================================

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
