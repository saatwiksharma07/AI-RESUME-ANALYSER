// ============================
// Structured Experience
// ============================

// Dates inside achievement bullets should never create fictitious employers.
function extractExperience(text) {
    const lines = getSectionLines(text, "experience");
    if (!lines.length) return [];

    const jobs = [];
    let currentJob = null;

    const month = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
    const point = "(?:" + month + "\\.?\\s+)?(?:19|20)\\d{2}";
    const end = "(?:" + point + "|present|current|ongoing|till\\s+date)";
    const dateSpan = point + "(?:\\s*(?:[-–—]|to)\\s*" + end + ")?";
    const endDate = new RegExp("(?:\\[(" + dateSpan + ")\\]|(" + dateSpan + "))\\s*$", "i");
    const dateOnly = new RegExp("^" + dateSpan + "$", "i");

    function saveJob() {
        if (!currentJob) return;
        currentJob.description = currentJob.description.replace(/\s+/g, " ").trim();
        if (currentJob.company) jobs.push(currentJob);
    }

    for (const sourceLine of lines) {
        const line = String(sourceLine || "").trim();
        if (!line) continue;

        // Some PDF layouts print the duration on the line below the job
        // heading. Keep this duration but never treat it as a new employer.
        if (dateOnly.test(line)) {
            if (currentJob && !currentJob.description && !currentJob.duration)
                currentJob.duration = line;
            continue;
        }

        const isBullet = /^(?:[•●▪◦*]|[-–—])\s+/.test(line);
        const dateMatch = endDate.exec(line);
        const startsWithAction = /^(?:built|created|developed|delivered|designed|deployed|led|managed|implemented|improved|increased|reduced|worked|collaborated|launched|supported|achieved|optimized|automated|maintained|migrated)\b/i.test(line);

        const isHeader = Boolean(dateMatch) && !isBullet && !startsWithAction &&
            line.length <= 145 && !/[.!?]\s*$/.test(line) &&
            // Require a role/employer separator to reduce accidental matches
            // against descriptions containing "2024".
            /(?:\s[-–—|]\s)|(?:\s+at\s+)/i.test(line);

        if (isHeader) {
            saveJob();
            const duration = (dateMatch[1] || dateMatch[2] || "").trim();
            const header = line.slice(0, dateMatch.index).trim().replace(/\s*[-–—|]\s*$/, "");
            // Do not split hyphenated company names (e.g. New-Age Tech).
            const parts = header.split(/\s+[-–—|]\s+/).map(part => part.trim()).filter(Boolean);
            currentJob = {
                company: parts[0] || "",
                role: parts.slice(1).join(" - "),
                duration,
                description: ""
            };
            continue;
        }
        if (currentJob) currentJob.description += line + " ";
    }

    saveJob();
    return jobs;
}
