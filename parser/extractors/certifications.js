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

        if (!cleanLine || cleanLine.length <= 2) {
            return;
        }

        const lower = cleanLine.toLowerCase();

        const looksLikeCertification =
            lower.includes("certified") ||
            lower.includes("certification") ||
            lower.includes("certificate") ||
            lower.includes("az-900") ||
            lower.includes("ai-900");

        if (looksLikeCertification) {
            certifications.push(cleanLine);
        }
    });

    return [
        ...new Map(
            certifications.map(certification => [
                certification.toLowerCase(),
                certification
            ])
        ).values()
    ];
}
