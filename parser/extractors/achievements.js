// ============================
// Structured Achievements
// ============================

function extractAchievements(text) {
    const lines = getSectionLines(text, "achievements");
    if (!lines.length) return [];

    const achievements = [];

    lines.forEach(line => {
        const cleanLine = String(line || "")
            .replace(/^[•●▪◦\-*]\s*/, "")
            .replace(/\s+/g, " ")
            .trim();

        if (!cleanLine || cleanLine.length <= 2) return;

        const normalized = normalizeHeading(cleanLine);

        // These are category labels inside the achievements section, not
        // achievements themselves. Their following bullet/content lines are
        // retained by getSectionLines().
        if (/^(personal|team) awards and achievements$/i.test(normalized)) return;

        // Avoid leaking a partial heading caused by PDF text extraction.
        if (/^(and )?achievements$/i.test(normalized)) return;

        const lower = cleanLine.toLowerCase();
        const looksLikeCertification =
            lower.includes("certified") ||
            lower.includes("certification") ||
            lower.includes("certificate") ||
            lower.includes("az-900") ||
            lower.includes("ai-900");

        if (!looksLikeCertification) achievements.push(cleanLine);
    });

    return [...new Map(
        achievements.map(achievement => [achievement.toLowerCase(), achievement])
    ).values()];
}
