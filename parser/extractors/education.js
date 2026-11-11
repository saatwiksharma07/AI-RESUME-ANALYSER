// ============================
// Structured education
// ============================

function findDegree(text) {
    const source = String(text || "");
    return [...degreeDatabase]
        .sort((first, second) => second.length - first.length)
        .find(degree => {
            const escaped = degree.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            // An abbreviation such as MBA must be a complete term, not
            // letters inside a university or city name (e.g. Mumbai).
            // Unicode letter/number boundaries also protect non-ASCII names.
            return new RegExp("(^|[^\\p{L}\\p{N}])" + escaped +
                "(?=$|[^\\p{L}\\p{N}])", "iu").test(source);
        }) || "";
}

function extractYear(text) {
    const years = text.match(/\b(?:19|20)\d{2}\b/g);
    return years ? years[years.length - 1] : "";
}

function extractCgpa(text) {
    const match = text.match(/(?:cgpa|gpa|percentage|percent)\s*[:\-]?\s*(\d+(?:\.\d+)?\s*%?)/i);
    return match ? match[1].replace(/\s/g, "") : "";
}

function extractEducation(text) {
    const lines = getSectionLines(text, "education");
    const records = [];

    lines.forEach((line, index) => {
        const degree = findDegree(line);
        if (!degree) return;

        // A degree line and its surrounding lines usually make one visual education record.
        const context = lines.slice(Math.max(0, index - 1), Math.min(lines.length, index + 3));
        const combined = context.join(" | ");
        const institutionLines = context.filter(item =>
            /(university|college|institute|school|academy|polytechnic)/i.test(item)
        );
        const college = institutionLines.find(item => /college|institute|school|academy|polytechnic/i.test(item)) || "";
        const university = institutionLines.find(item => /university/i.test(item)) || "";

        records.push({
            degree,
            college: college.replace(degree, "").trim(),
            university: university.replace(degree, "").trim(),
            cgpa: extractCgpa(combined),
            year: extractYear(combined)
        });
    });

    return uniqueRecords(records, record => `${record.degree}|${record.college}|${record.university}|${record.year}`);
}
