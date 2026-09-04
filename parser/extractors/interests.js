// ============================
// Structured Interests
// ============================

function extractInterests(text) {
    const lines = getSectionLines(text, "interests");
    if (!lines.length) return [];

    return lines
        .join(",")
        .split(/[,;|•●▪◦]+/)
        .map(item => item.replace(/^[\-*]\s*/, "").trim())
        .filter(Boolean)
        .filter(item => {
            const normalized = normalizeHeading(item);
            // Never surface fragments of a preceding section heading.
            if (/^(and )?achievements$/i.test(normalized)) return false;
            if (/^(personal|team) awards and achievements$/i.test(normalized)) return false;
            if (/^awards and achievements$/i.test(normalized)) return false;
            return true;
        });
}
