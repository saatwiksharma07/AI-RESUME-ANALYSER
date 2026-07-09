// ============================
// Clean Resume Text
// ============================

function cleanResumeText(text) {

    return text
        .replace(/\s+/g, " ")
        .trim();

}


// ============================
// Extract Email
// ============================

function extractEmail(text) {

    const emailRegex =
        /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

    const match = text.match(emailRegex);

    return match ? match[0] : "Email Not Found";

}


// ============================
// Extract Name
// ============================

function extractName(text) {

    const email = extractEmail(text);

    if (email === "Email Not Found") {

        return "Name Not Found";

    }

    // Everything before the email
    let possibleName = text.substring(0, text.indexOf(email));

    // Remove unwanted words
    possibleName = possibleName
        .replace(/DOB.*$/i, "")
        .replace(/Date of Birth.*$/i, "")
        .replace(/Phone.*$/i, "")
        .replace(/Mobile.*$/i, "")
        .replace(/Address.*$/i, "")
        .replace(/E-?mail.*$/i, "")
        .trim();

    // Keep only letters and spaces
    possibleName = possibleName.replace(/[^A-Za-z\s]/g, " ");

    // Remove extra spaces
    possibleName = possibleName.replace(/\s+/g, " ").trim();

    const words = possibleName.split(" ");

    if (words.length >= 2) {

        return words[0] + " " + words[1];

    }

    return "Name Not Found";

}

// ============================
// Extract Phone Number
// ============================

function extractPhone(text) {

    // Match phone numbers with different separators
    const phoneRegex =
        /(\+?\d[\d\s\-()]{8,}\d)/g;

    const matches = text.match(phoneRegex);

    if (!matches) {

        return "Phone Not Found";

    }

    for (let phone of matches) {

        // Remove everything except digits
        const digits = phone.replace(/\D/g, "");

        // Indian phone numbers usually have 10–13 digits
        if (digits.length >= 10 && digits.length <= 13) {

            return phone.trim();

        }

    }

    return "Phone Not Found";

}

// ============================
// Extract Skills
// ============================

function extractSkills(text) {

    const foundSkills = [];

    const lowerText = text.toLowerCase();

    skillsDatabase.forEach(skill => {

        const regex = new RegExp(
            "\\b" +
            skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").toLowerCase() +
            "\\b",
            "i"
        );

        if (regex.test(lowerText)) {

            foundSkills.push(skill);

        }

    });

    return [...new Set(foundSkills)];

}

// ============================
// Extract Education
// ============================

function extractEducation(text) {

    const education = [];

    degreeDatabase.forEach(degree => {

        const regex = new RegExp(
            degree.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            "i"
        );

        if (regex.test(text)) {

            education.push(degree);

        }

    });

    education.sort((a, b) => b.length - a.length);

    const filtered = [];

    education.forEach(item => {

    if (!filtered.some(x => x.includes(item))) {

        filtered.push(item);

    }

});

return filtered;

}

// ============================
// Extract Experience Section
// ============================

function extractExperience(text) {

    const upperText = text.toUpperCase();

    const startIndex = upperText.indexOf("WORK EXPERIENCE");

    if (startIndex === -1) {

        return [];

    }

    let endIndex = upperText.length;

    const endingSections = [

        "PROJECTS",

        "CERTIFICATIONS",

        "ACHIEVEMENTS",

        "EDUCATION",

        "SKILLS",

        "TECHNICAL SKILLS"

    ];

    endingSections.forEach(section => {

        const index = upperText.indexOf(section, startIndex + 10);

        if (index !== -1 && index < endIndex) {

            endIndex = index;

        }

    });

    const experienceSection = text.substring(startIndex, endIndex);

    console.log("========== EXPERIENCE SECTION ==========");

    console.log(experienceSection);

    console.log("========================================");

    return experienceSection;

}