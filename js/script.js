// ============================
// PDF.js Worker
// ============================

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";


// ============================
// Reveal Animation
// ============================

const reveals = document.querySelectorAll(".reveal");

window.addEventListener("scroll", revealCards);

function revealCards() {

    reveals.forEach((card) => {

        const top = card.getBoundingClientRect().top;

        const visible = window.innerHeight - 120;

        if (top < visible) {

            card.classList.add("active");

        }

    });

}

revealCards();


// ============================
// Resume Object
// ============================

const resumeData = {

    name: "",
    email: "",
    phone: "",
    linkedin: "",
    github: "",
    summary: "",
    skills: [],
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    languages: [],
    achievements: [],
    interests: []

};


// ============================
// Resume State
// ============================

let latestATSResult = null;

let resumeText = "";


// ============================
// Resume Upload Elements
// ============================

const resumeInput =
    document.getElementById("resumeInput");

const fileName =
    document.getElementById("fileName");

const fileSize =
    document.getElementById("fileSize");

const uploadBox =
    document.getElementById("uploadBox");

const removeFile =
    document.getElementById("removeFile");

const analyzeBtn =
    document.getElementById("analyzeBtn");


// ============================
// Safety Check
// ============================

if (
    !resumeInput ||
    !fileName ||
    !fileSize ||
    !uploadBox ||
    !removeFile ||
    !analyzeBtn
) {

    console.error(
        "Resume upload elements could not be found."
    );

}


// =========================================================
// FILE SELECTION
// =========================================================

resumeInput.addEventListener("change", () => {

    const file = resumeInput.files[0];

    if (!file) {
        return;
    }


    // ============================
    // Validate File Type
    // ============================

    const isPDF =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

    if (!isPDF) {

        alert("Please upload a PDF file.");

        resumeInput.value = "";

        return;
    }


    // ============================
    // Validate File Size
    // ============================

    const maxSize =
        5 * 1024 * 1024; // 5 MB

    if (file.size > maxSize) {

        alert(
            "File size must be less than 5 MB."
        );

        resumeInput.value = "";

        return;
    }


    // ============================
    // Display File Information
    // ============================

    fileName.textContent =
        file.name;

    fileSize.textContent =
        (file.size / 1024).toFixed(2) +
        " KB";


    // ============================
    // Show Selected File State
    // ============================

    uploadBox.classList.add("has-file");


    // ============================
    // Reset Analyze Button
    // ============================

    analyzeBtn.textContent =
        "Analyze Resume";

    analyzeBtn.classList.remove(
        "analyzing"
    );

});


// =========================================================
// ANALYZE RESUME
// =========================================================

analyzeBtn.addEventListener(
    "click",
    async () => {

        const file =
            resumeInput.files[0];


        // ============================
        // No File Check
        // ============================

        if (!file) {

            alert(
                "Please select a resume first."
            );

            return;
        }


        // ============================
        // Button Loading State
        // ============================

        analyzeBtn.textContent =
            "Analyzing...";

        analyzeBtn.classList.add(
            "analyzing"
        );


        try {

            // =================================================
            // READ PDF
            // =================================================

            const arrayBuffer =
                await file.arrayBuffer();

            const typedArray =
                new Uint8Array(arrayBuffer);


            // =================================================
            // LOAD PDF WITH PDF.JS
            // =================================================

            const pdf =
                await pdfjsLib.getDocument({
                    data: typedArray
                }).promise;


            console.log(
                "================================="
            );

            console.log(
                "PDF Loaded Successfully"
            );

            console.log(
                "Total Pages :",
                pdf.numPages
            );

            console.log(
                "================================="
            );


            // =================================================
            // READ ALL PAGES
            // =================================================

            resumeText = "";


            for (
                let pageNum = 1;
                pageNum <= pdf.numPages;
                pageNum++
            ) {

                console.log(
                    "Reading Page :",
                    pageNum
                );


                const page =
                    await pdf.getPage(
                        pageNum
                    );


                const textContent =
                    await page.getTextContent();


                const pageText =
                    reconstructPdfLines(
                        textContent.items
                    );


                resumeText +=
                    pageText + "\n\n";

            }


            // =================================================
            // RAW RESUME
            // =================================================

            console.log(
                "=========== RAW RESUME =========="
            );

            console.log(
                resumeText
            );


            // =================================================
            // INITIALIZE PARSER
            // =================================================

            initializeParser(
                resumeText
            );


            console.log(
                "========== PARSER STATE =========="
            );

            console.log(
                ParserState
            );

            console.log(
                "================================="
            );


            // =================================================
            // EXTRACT RESUME DATA
            // =================================================

            resumeData.name =
                extractName(
                    ParserState.cleanedText
                );


            resumeData.email =
                extractEmail(
                    ParserState.cleanedText
                );


            resumeData.phone =
                extractPhone(
                    ParserState.cleanedText
                );


            resumeData.linkedin =
                extractLinkedIn(
                    ParserState.cleanedText
                );


            resumeData.github =
                extractGitHub(
                    ParserState.cleanedText
                );


            resumeData.summary =
                extractSummary(
                    ParserState.cleanedText
                );


            resumeData.skills =
                extractSkills(
                    ParserState.cleanedText
                );


            resumeData.education =
                extractEducation(
                    ParserState.cleanedText
                );


            resumeData.experience =
                extractExperience(
                    ParserState.cleanedText
                );


            resumeData.projects =
                extractProjects(
                    ParserState.cleanedText
                );


            resumeData.certifications =
                extractCertifications(
                    ParserState.cleanedText
                );


            resumeData.languages =
                extractLanguages(
                    ParserState.cleanedText
                );


            resumeData.achievements =
                extractAchievements(
                    ParserState.cleanedText
                );


            resumeData.interests =
                extractInterests(
                    ParserState.cleanedText
                );


            // =================================================
            // ATS SCORE
            // =================================================

            latestATSResult =
                ATS.calculateATSScore(
                    resumeData
                );


            // =================================================
            // DISPLAY EXTRACTED DATA IN CONSOLE
            // =================================================

            console.log(
                "================================="
            );

            console.log(
                "Extracted Resume Data"
            );

            console.table(
                resumeData
            );


            console.log(
                "Name :",
                resumeData.name
            );

            console.log(
                "Email :",
                resumeData.email
            );

            console.log(
                "Phone :",
                resumeData.phone
            );

            console.log(
                "LinkedIn :",
                resumeData.linkedin
            );

            console.log(
                "GitHub :",
                resumeData.github
            );

            console.log(
                "Summary :",
                resumeData.summary
            );

            console.log(
                "Skills :",
                resumeData.skills
            );

            console.log(
                "Education :",
                resumeData.education
            );

            console.log(
                "Experience :",
                resumeData.experience
            );

            console.table(
                resumeData.experience
            );

            console.log(
                "Projects :",
                resumeData.projects
            );

            console.log(
                "Certifications :",
                resumeData.certifications
            );

            console.log(
                "Languages :",
                resumeData.languages
            );

            console.log(
                "Achievements :",
                resumeData.achievements
            );

            console.log(
                "Interests :",
                resumeData.interests
            );


            // =================================================
            // ATS RESULT
            // =================================================

            console.log(
                "========== ATS RESULT =========="
            );

            console.log(
                latestATSResult
            );

            console.log(
                "ATS Score :",
                latestATSResult.totalScore
            );

            console.log(
                "Grade :",
                latestATSResult.grade
            );

            console.log(
                "Status :",
                latestATSResult.status
            );

            console.log(
                "Section Scores :",
                latestATSResult.sections
            );

            console.log(
                "Feedback :",
                latestATSResult.feedback
            );

            console.log(
                "================================="
            );


            // =================================================
            // ANALYSIS COMPLETE
            // =================================================

            analyzeBtn.textContent =
                "Analysis Complete ✓";


        }

        catch (error) {

            // =================================================
            // ERROR HANDLING
            // =================================================

            console.error(
                "Resume Analysis Error:",
                error
            );


            alert(
                "Error analyzing the resume. Please try again."
            );


            analyzeBtn.textContent =
                "Analyze Resume";


        }

        finally {

            analyzeBtn.classList.remove(
                "analyzing"
            );

        }

    }
);


// =========================================================
// REMOVE SELECTED RESUME
// =========================================================

removeFile.addEventListener(
    "click",
    () => {


        // ============================
        // Clear File Input
        // ============================

        resumeInput.value = "";


        // ============================
        // Clear File Information
        // ============================

        fileName.textContent = "";

        fileSize.textContent = "";


        // ============================
        // Reset Upload Box
        // ============================

        uploadBox.classList.remove(
            "has-file"
        );

        uploadBox.classList.remove(
            "drag-over"
        );


        // ============================
        // Reset Analyze Button
        // ============================

        analyzeBtn.textContent =
            "Analyze Resume";

        analyzeBtn.classList.remove(
            "analyzing"
        );


        // ============================
        // Reset Resume Data
        // ============================

        resumeData.name = "";

        resumeData.email = "";

        resumeData.phone = "";

        resumeData.linkedin = "";

        resumeData.github = "";

        resumeData.summary = "";

        resumeData.skills = [];

        resumeData.education = [];

        resumeData.experience = [];

        resumeData.projects = [];

        resumeData.certifications = [];

        resumeData.languages = [];

        resumeData.achievements = [];

        resumeData.interests = [];


        // ============================
        // Reset Analysis State
        // ============================

        resumeText = "";

        latestATSResult = null;


        // ============================
        // Reset Parser State
        // ============================

        if (
            typeof ParserState !==
            "undefined"
        ) {

            ParserState.originalText =
                "";

            ParserState.cleanedText =
                "";

            ParserState.lines =
                [];

            ParserState.sections =
                {};

        }


        console.log(
            "Resume removed and analysis state reset."
        );

    }
);


// =========================================================
// DRAG & DROP
// =========================================================


// ============================
// Drag Over
// ============================

uploadBox.addEventListener(
    "dragover",
    (event) => {

        event.preventDefault();

        uploadBox.classList.add(
            "drag-over"
        );

    }
);


// ============================
// Drag Leave
// ============================

uploadBox.addEventListener(
    "dragleave",
    () => {

        uploadBox.classList.remove(
            "drag-over"
        );

    }
);


// ============================
// Drop
// ============================

uploadBox.addEventListener(
    "drop",
    (event) => {

        event.preventDefault();


        uploadBox.classList.remove(
            "drag-over"
        );


        const files =
            event.dataTransfer.files;


        if (
            !files ||
            files.length === 0
        ) {

            return;

        }


        const file =
            files[0];


        // ============================
        // Put File Into Input
        // ============================

        const dataTransfer =
            new DataTransfer();


        dataTransfer.items.add(
            file
        );


        resumeInput.files =
            dataTransfer.files;


        // ============================
        // Trigger Normal File Selection
        // ============================

        resumeInput.dispatchEvent(
            new Event("change")
        );

    }
);