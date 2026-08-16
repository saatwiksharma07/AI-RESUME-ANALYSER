// ============================
// Structured Achievements
// ============================

function extractAchievements(text) {

    const lines = getSectionLines(text, "achievements");

    if (!lines.length) {
        return [];
    }

    const achievements = [];

    lines.forEach(line => {

        const cleanLine = line
            .replace(/^[•\-*]\s*/, "")
            .replace(/\s+/g, " ")
            .trim();

        if (!cleanLine) {
            return;
        }

        const lower = cleanLine.toLowerCase();

        // Keep achievement/hackathon/award entries here.
        // Certification entries are handled separately.
        const looksLikeCertification =
            lower.includes("certified") ||
            lower.includes("certification") ||
            lower.includes("certificate") ||
            lower.includes("az-900") ||
            lower.includes("ai-900");

        if (!looksLikeCertification) {
            achievements.push(cleanLine);
        }
    });

    return [
        ...new Map(
            achievements.map(achievement => [
                achievement.toLowerCase(),
                achievement
            ])
        ).values()
    ];
}
