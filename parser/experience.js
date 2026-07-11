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
