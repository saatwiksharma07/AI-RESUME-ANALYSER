// ============================
// Structured Certifications
// ============================
function extractCertifications(text) {
    const lines = getSectionLines(text, "certifications");
    if (!lines.length) {
        return [];
    }
    const certifications = [];
    lines.forEach(line => {
        const cleanLine = line
            .replace(/^[•\-*]\s*/, "")
            .replace(/\s+/g, " ")
            .trim();
        if (cleanLine.length > 2) {
            certifications.push(cleanLine);
        }
    });
    return [...new Set(certifications)];
}
