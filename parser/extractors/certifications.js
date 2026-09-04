// ============================
// Structured Certifications
// ============================

function looksLikeCertificationText(line) {
    const lower = String(line || "").toLowerCase();
    return (
        lower.includes("certified") ||
        lower.includes("certification") ||
        lower.includes("certificate") ||
        lower.includes("credential") ||
        /\baz-\d{3}\b/i.test(lower) ||
        /\bai-\d{3}\b/i.test(lower) ||
        lower.includes("ncfm") ||
        lower.includes("dealers' module") ||
        lower.includes("dealers module") ||
        lower.includes("professional license") ||
        lower.includes("professional licence")
    );
}

function cleanCertificationLine(line) {
    return String(line || "")
        .replace(/^[•●▪◦\-*]\s*/, "")
        .replace(/\s+/g, " ")
        .trim();
}

function extractCertifications(text) {
    const certifications = [];

    // Normal dedicated/compound certification section.
    const sectionLines = getSectionLines(text, "certifications");
    sectionLines.forEach(line => {
        const cleanLine = cleanCertificationLine(line);
        if (cleanLine.length > 2 && looksLikeCertificationText(cleanLine)) {
            certifications.push(cleanLine);
        }
    });

    // Some resumes place a qualification/certification directly inside
    // EDUCATIONAL QUALIFICATIONS with no CERTIFICATIONS heading. This is
    // especially common for finance/business resumes (e.g. NCFM modules).
    const educationLines = getSectionLines(text, "education");
    educationLines.forEach(line => {
        const cleanLine = cleanCertificationLine(line);
        if (cleanLine.length > 2 && looksLikeCertificationText(cleanLine)) {
            certifications.push(cleanLine);
        }
    });

    return [...new Map(
        certifications.map(certification => [certification.toLowerCase(), certification])
    ).values()];
}
