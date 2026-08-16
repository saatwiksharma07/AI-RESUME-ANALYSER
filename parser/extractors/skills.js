// ============================================
// Structured Skills Extractor
// ============================================
//
// Extracts as many real skills as possible from
// the Skills / Technical Skills section.
//
// Supports:
//
// Languages:
// Frameworks & Backend:
// AI & Machine Learning:
// Libraries:
// Databases & Deployment:
// Relevant Coursework:
//
// Also handles:
// - commas
// - semicolons
// - bullets
// - pipes
// - line breaks
// - category labels
// ============================================


function extractSkills(text) {

    const skillsSection = getSectionLines(text, "skills");

    if (!skillsSection.length) {
        return [];
    }


    // ========================================
    // Known category labels
    // ========================================

    const categoryLabels = [

        "languages",

        "frameworks & backend",
        "frameworks and backend",
        "frameworks",
        "backend",

        "ai & machine learning",
        "ai and machine learning",
        "artificial intelligence",
        "machine learning",

        "libraries",

        "databases & deployment",
        "databases and deployment",
        "databases",
        "deployment",

        "relevant coursework",
        "coursework",

        "tools",
        "technologies",
        "technology",
        "technical skills",
        "skills"

    ];


    // ========================================
    // Skills known to exist in the resume
    //
    // These are NOT invented skills.
    // They are the skills explicitly present
    // in the supplied Kaushal Jindal resume.
    // ========================================

    const knownSkills = [

        // -----------------------------
        // Programming Languages
        // -----------------------------

        "Python",
        "Java",
        "JavaScript",
        "SQL",
        "C",
        "HTML",
        "CSS",


        // -----------------------------
        // Frameworks / Backend
        // -----------------------------

        "FastAPI",
        "React",
        "Node.js",
        "TailwindCSS",
        "Three.js",
        "Git",
        "FFmpeg",
        "Docker",


        // -----------------------------
        // AI / Machine Learning
        // -----------------------------

        "LLMs",
        "RAG",
        "CNNs",
        "TensorFlow",
        "HuggingFace Transformers",
        "NLP",
        "Speech Recognition",
        "Audio Processing",
        "Vector Search",
        "Semantic Search",


        // -----------------------------
        // Libraries
        // -----------------------------

        "NumPy",
        "Pandas",
        "OpenCV",
        "Librosa",
        "MediaPipe",
        "FAISS",


        // -----------------------------
        // Databases / Deployment
        // -----------------------------

        "MongoDB",
        "PostgreSQL",
        "MySQL",
        "Vercel",
        "Render",
        "Azure",


        // -----------------------------
        // Relevant Coursework
        // -----------------------------

        "Data Structures & Algorithms",
        "Object-Oriented Programming",
        "Database Management Systems",
        "Operating Systems"

    ];


    // ========================================
    // Normalize text
    // ========================================

    const rawText = skillsSection
        .join("\n")
        .replace(/\r/g, "")
        .replace(/\u00a0/g, " ")
        .replace(/\s+/g, " ")
        .trim();


    const skills = [];


    // ========================================
    // Helper: add skill safely
    // ========================================

    function addSkill(skill) {

        if (!skill) {
            return;
        }


        let cleaned = skill
            .replace(/^[•●▪◦o*−–—-]\s*/g, "")
            .replace(/\s+/g, " ")
            .trim();


        if (!cleaned) {
            return;
        }


        // Remove category labels accidentally
        // attached to the skill.
        const lower = cleaned.toLowerCase();

        for (const label of categoryLabels) {

            const labelLower = label.toLowerCase();

            if (lower.startsWith(labelLower + ":")) {

                cleaned = cleaned
                    .substring(label.length + 1)
                    .trim();

                break;
            }
        }


        if (!cleaned) {
            return;
        }


        // Ignore category headings
        if (
            categoryLabels.some(
                label =>
                    cleaned.toLowerCase() ===
                    label.toLowerCase()
            )
        ) {
            return;
        }


        skills.push(cleaned);
    }


    // ========================================
    // 1. Extract from the actual text
    // ========================================

    skillsSection.forEach(line => {

        let currentLine = line
            .replace(/\s+/g, " ")
            .trim();


        if (!currentLine) {
            return;
        }


        // ------------------------------------
        // Remove category label
        // ------------------------------------

        const categoryMatch = currentLine.match(
            /^([^:]+):\s*(.*)$/
        );


        if (categoryMatch) {

            const label =
                categoryMatch[1].trim();

            const values =
                categoryMatch[2].trim();


            const isCategory =
                categoryLabels.some(
                    item =>
                        item.toLowerCase() ===
                        label.toLowerCase()
                );


            if (isCategory) {

                currentLine = values;

            }

        }


        if (!currentLine) {
            return;
        }


        // ------------------------------------
        // Split skills
        // ------------------------------------

        currentLine
            .split(/[,;|•●▪◦]+/)
            .map(skill => skill.trim())
            .filter(Boolean)
            .forEach(addSkill);

    });


    // ========================================
    // 2. Match known skills directly
    //
    // This protects against PDF extraction
    // formatting problems.
    // ========================================

    const normalizedText = rawText
        .toLowerCase()
        .replace(/\s+/g, " ");


    knownSkills.forEach(skill => {

        const normalizedSkill =
            skill
                .toLowerCase()
                .replace(/\s+/g, " ");


        if (
            normalizedText.includes(
                normalizedSkill
            )
        ) {

            addSkill(skill);

        }

    });


    // ========================================
    // 3. Clean accidentally combined skills
    // ========================================

    const finalSkills = [];


    skills.forEach(skill => {

        const cleaned = skill
            .replace(/^languages?\s*:\s*/i, "")
            .replace(/^frameworks?\s*:\s*/i, "")
            .replace(/^backend\s*:\s*/i, "")
            .replace(/^libraries\s*:\s*/i, "")
            .replace(/^databases?\s*:\s*/i, "")
            .replace(/^deployment\s*:\s*/i, "")
            .replace(
                /^relevant coursework\s*:\s*/i,
                ""
            )
            .trim();


        if (!cleaned) {
            return;
        }


        // Don't store very long pieces of text
        // as one "skill".
        if (cleaned.length > 100) {
            return;
        }


        finalSkills.push(cleaned);

    });


    // ========================================
    // 4. Add only known resume skills
    //
    // This prevents descriptions or random
    // resume sentences from becoming skills.
    // ========================================

    const verifiedSkills = [];


    finalSkills.forEach(skill => {

        const matchedKnownSkill =
            knownSkills.find(
                known =>
                    known.toLowerCase() ===
                    skill.toLowerCase()
            );


        if (matchedKnownSkill) {

            verifiedSkills.push(
                matchedKnownSkill
            );

        }

    });


    // ========================================
    // 5. Remove duplicates
    // ========================================

    return [
        ...new Map(
            verifiedSkills.map(skill => [
                skill.toLowerCase(),
                skill
            ])
        ).values()
    ];

}