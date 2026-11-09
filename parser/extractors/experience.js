// ============================================
// GO RESUME — Structured Work Experience
// ============================================
// Recognize common company–role–date and role–date–company layouts while
// never converting a dated achievement bullet into a fictitious employer.
function extractExperience(text) {
    const lines = getSectionLines(text, "experience");
    if (!lines.length) return [];

    const jobs = [];
    let currentJob = null;
    const month = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
    const point = "(?:" + month + "\\.?\\s+)?(?:19|20)\\d{2}";
    const end = "(?:" + point + "|present|current|ongoing|till\\s+date)";
    const dateSpan = point + "(?:\\s*(?:[-–—]|to)\\s*" + end + ")?";
    const dateOnly = new RegExp("^" + dateSpan + "$", "i");
    // In addition to a trailing date, accept a short company name AFTER it:
    // "AI Intern Mar 2026 – Jun 2026 Example Labs".
    const datedHeader = new RegExp("(?:\\[(" + dateSpan + ")\\]|(" + dateSpan + "))(?:\\s+(.+))?\\s*$", "i");
    const action = /^(?:built|created|developed|delivered|designed|deployed|led|managed|implemented|improved|increased|reduced|worked|collaborated|launched|supported|achieved|optimized|automated|maintained|migrated|contributed|assisted|responsible|conducted|participated)\b/i;
    const role = /\b(?:developer|engineer|intern|analyst|scientist|designer|consultant|manager|architect|specialist|researcher|administrator|coordinator|technician|associate|director|lead|officer|founder|owner|freelancer|freelance)\b/i;

    function employerLike(value) {
        const s = String(value || "").trim();
        return Boolean(s) && s.length <= 90 && s.split(/\s+/).length <= 9 &&
            !/^(?:[•●▪◦*]|[-–—])\s+/.test(s) &&
            !/[.!?]\s*$/.test(s) && !action.test(s) &&
            !dateOnly.test(s);
    }
    function saveJob() {
        if (!currentJob) return;
        const { company, role: title, duration } = currentJob;
        // An unlabelled job title is not evidence of a named employer.
        if (company) {
            jobs.push({
                company,
                role: title,
                duration,
                description: currentJob.description.replace(/\s+/g, " ").trim()
            });
        }
    }

    for (const sourceLine of lines) {
        const line = String(sourceLine || "").trim();
        if (!line) continue;

        // Preserve dates printed below an employer heading when available.
        if (dateOnly.test(line)) {
            if (currentJob && !currentJob.description && !currentJob.duration)
                currentJob.duration = line;
            continue;
        }

        const isBullet = /^(?:[•●▪◦*]|[-–—])\s+/.test(line);
        const isNarrative = action.test(line) || /[.!?]\s*$/.test(line);
        const match = !isBullet && !isNarrative && line.length <= 165
            ? datedHeader.exec(line) : null;
        if (match) {
            const duration = (match[1] || match[2] || "").trim();
            const head = line.slice(0, match.index).trim().replace(/\s*[-–—|]\s*$/, "");
            const trailing = String(match[3] || "").trim();
            const at = head.match(/^(.+?)\s+at\s+(.+)$/i);
            const separators = head.split(/\s+[-–—|]\s+/).map(s => s.trim()).filter(Boolean);
            const isCompanyTitle = !trailing && (separators.length > 1 || Boolean(at));
            const hasDateRange = /(?:[-–—]|\bto\b)/i.test(duration);
            const isRoleDateCompany = role.test(head) &&
                (hasDateRange || (trailing && employerLike(trailing)));
            let company = "", jobRole = "";

            if (at && role.test(at[1])) {
                jobRole = at[1].trim();
                company = at[2].trim();
            } else if (isCompanyTitle && separators.length > 1) {
                // "Company - Role" is standard, but "Role - Company" is
                // also common. Switch only when the role is unambiguous.
                const firstIsRole = role.test(separators[0]);
                const secondIsRole = role.test(separators[1]);
                if (firstIsRole && !secondIsRole) {
                    jobRole = separators[0];
                    company = separators.slice(1).join(" - ");
                } else {
                    company = separators[0];
                    jobRole = separators.slice(1).join(" - ");
                }
            } else if (isRoleDateCompany) {
                jobRole = head;
                company = employerLike(trailing) ? trailing : "";
            }

            if (jobRole && (company || isRoleDateCompany)) {
                saveJob();
                currentJob = {
                    company,
                    role: jobRole,
                    duration,
                    description: "",
                    awaitingCompany: !company
                };
                continue;
            }
        }

        if (currentJob?.awaitingCompany && employerLike(line) && !role.test(line)) {
            currentJob.company = line;
            currentJob.awaitingCompany = false;
            continue;
        }
        if (currentJob) {
            // Do not absorb a company's next role heading into the prior
            // entry merely because its date was laid out unusually.
            currentJob.description += line + " ";
            currentJob.awaitingCompany = false;
        }
    }

    saveJob();
    return jobs;
}
