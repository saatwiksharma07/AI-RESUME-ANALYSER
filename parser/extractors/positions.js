// ============================
// Structured Positions of Responsibility
// ============================

function extractPositions(text) {
    const lines = getSectionLines(text, "positions");
    if (!lines.length) return [];

    return [
        ...new Map(
            lines
                .map(line => line.replace(/^[•\-*o]\s*/, "").replace(/\s+/g, " ").trim())
                .filter(Boolean)
                .map(item => [item.toLowerCase(), item])
        ).values()
    ];
}
