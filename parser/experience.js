// ============================
// Structured Experience
// ============================

function extractExperience(text) {

    const lines = getSectionLines(text, "experience");

    if (!lines.length) {
        return [];
    }

    const jobs = [];
    let currentJob = null;

    function saveJob() {

        if (!currentJob) return;

        currentJob.description = currentJob.description
            .replace(/\s+/g, " ")
            .trim();

        jobs.push(currentJob);

    }

    lines.forEach(line => {

        line = line.trim();

        if (!line) return;

        // Detect a line that contains employment dates
        const hasDate =
    /\b(?:19|20)\d{2}\b|present|current|ongoing|till\s+date/i.test(line);

if (hasDate) {

    saveJob();

    const durationMatch = line.match(
        /\[([^\]]+)\]$/
    );

    let duration = "";
    let header = line;

    if (durationMatch) {

        duration = durationMatch[1].trim();

        header = line.replace(durationMatch[0], "").trim();

    }

    const parts = header
        .split(/\s*[-–]\s*/)
        .map(part => part.trim())
        .filter(Boolean);

    currentJob = {
        company: parts[0] || "",
        role: parts[1] || "",
        duration,
        description: ""
    };

    return;
}

        // Everything after the header becomes description
        if (currentJob) {

            currentJob.description += line + " ";

        }

    });

    saveJob();

    return jobs;

}