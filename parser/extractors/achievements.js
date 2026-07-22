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