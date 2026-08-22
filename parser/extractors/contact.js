// ============================
// Contact details
// ============================

function extractEmail(text) {
    const match = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    return match ? match[0] : "Email Not Found";
}

function extractName(text) {
    const lines = normalizeResumeLines(text).slice(0, 8);
    const nameLine = lines.find(line => {
        const words = line.replace(/[^A-Za-z\s.'-]/g, "").trim().split(/\s+/);
        return words.length >= 2 && words.length <= 4 &&
            words.every(word => /^[A-Z][A-Za-z.'-]*$/.test(word));
    });

    return nameLine || "Name Not Found";
}

function extractPhone(text) {
    const matches = text.match(/(\+?\d[\d\s\-()]{8,}\d)/g) || [];
    const phone = matches.find(item => {
        const digits = item.replace(/\D/g, "");
        return digits.length >= 10 && digits.length <= 15;
    });

    return phone ? phone.trim() : "Phone Not Found";
}

function extractLinkedIn(text) {
    const match = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9-_%]+/i);
    return match ? match[0] : "LinkedIn Not Found";
}

function extractGitHub(text) {
    // Preserve the complete GitHub username exactly as it appears in the resume.
    // Do not collapse repeated characters: usernames such as "kaushaljindall"
    // are valid and must never become "kaushaljindal".
    const match = String(text || "").match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}[A-Za-z0-9])?)(?=$|[\s/?#.,;:|)\]])/i);
    if (!match) return "GitHub Not Found";

    const username = match[1];
    return `https://github.com/${username}`;
}
