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
// Resume Upload
// ============================

const resumeInput = document.getElementById("resumeInput");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const uploadBox = document.getElementById("uploadBox");
const removeFile = document.getElementById("removeFile");

resumeInput.addEventListener("change", async () => {

    const file = resumeInput.files[0];

    if (!file) return;


    // ============================
    // Check File Type
    // ============================

    if (file.type !== "application/pdf") {

        alert("Please upload a PDF file.");

        resumeInput.value = "";

        return;

    }


    // ============================
    // Check File Size
    // ============================

    const maxSize = 5 * 1024 * 1024; // 5 MB

    if (file.size > maxSize) {

        alert("File size must be less than 5 MB.");

        resumeInput.value = "";

        return;

    }


    // ============================
    // Display Selected File
    // ============================

    fileName.textContent = file.name;

    fileSize.textContent =
        (file.size / 1024).toFixed(2) + " KB";


    // ============================
    // Change Upload Box UI
    // ============================

    uploadBox.classList.add("has-file");


    // ============================
    // Read PDF
    // ============================

    try {

        const arrayBuffer = await file.arrayBuffer();

        const typedArray = new Uint8Array(arrayBuffer);

        const pdf = await pdfjsLib.getDocument({
            data: typedArray
        }).promise;
        
        uploadBox.classList.add("has-file");

        console.log("=================================");
        console.log("PDF Loaded Successfully");
        console.log("Total Pages :", pdf.numPages);
        console.log("=================================");

        let resumeText = "";

        for (
            let pageNum = 1;
            pageNum <= pdf.numPages;
            pageNum++
        ) {

            console.log("Reading Page :", pageNum);

            const page = await pdf.getPage(pageNum);

            const textContent = await page.getTextContent();

            const pageText =
                reconstructPdfLines(textContent.items);

            resumeText += pageText + "\n\n";

        }


        // ============================
        // RAW RESUME TEXT
        // ============================

        console.log("=========== RAW RESUME ==========");
        console.log(resumeText);


        // ============================
        // INITIALIZE PARSER
        // ============================

        initializeParser(resumeText);


        console.log("========== PARSER STATE ==========");

        console.log(ParserState);

        console.log("=================================");


        // ============================
        // Extract Data
        // ============================

        resumeData.name =
            extractName(ParserState.cleanedText);

        resumeData.email =
            extractEmail(ParserState.cleanedText);

        resumeData.phone =
            extractPhone(ParserState.cleanedText);

        resumeData.linkedin =
            extractLinkedIn(ParserState.cleanedText);

        resumeData.github =
            extractGitHub(ParserState.cleanedText);

        resumeData.summary =
            extractSummary(ParserState.cleanedText);

        resumeData.skills =
            extractSkills(ParserState.cleanedText);

        resumeData.education =
            extractEducation(ParserState.cleanedText);

        resumeData.experience =
            extractExperience(ParserState.cleanedText);

        resumeData.projects =
            extractProjects(ParserState.cleanedText);

        resumeData.certifications =
            extractCertifications(ParserState.cleanedText);

        resumeData.languages =
            extractLanguages(ParserState.cleanedText);

        resumeData.achievements =
            extractAchievements(ParserState.cleanedText);

        resumeData.interests =
            extractInterests(ParserState.cleanedText);


        // ============================
        // ATS SCORE
        // ============================

        const atsResult =
            ATS.calculateATSScore(resumeData);


        // ============================
        // CONSOLE OUTPUT
        // ============================

        console.log("=================================");
        console.log("Extracted Resume Data");

        console.table(resumeData);

        console.log("Name :", resumeData.name);
        console.log("Email:", resumeData.email);
        console.log("Phone :", resumeData.phone);
        console.log("Summary :", resumeData.summary);
        console.log("Skills :", resumeData.skills);
        console.log("Education :", resumeData.education);
        console.log("Experience :", resumeData.experience);

        console.table(resumeData.experience);

        console.log("Projects :", resumeData.projects);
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


        // ============================
        // ATS RESULT
        // ============================

        console.log("========== ATS RESULT ==========");

        console.log(atsResult);

        console.log(
            "ATS Score :",
            atsResult.totalScore
        );

        console.log(
            "Grade :",
            atsResult.grade
        );

        console.log(
            "Status :",
            atsResult.status
        );

        console.log(
            "Section Scores :",
            atsResult.sections
        );

        console.log(
            "Feedback :",
            atsResult.feedback
        );

        console.log("=================================");

    }

    catch (error) {

        console.error(error);

        alert("Error reading PDF.");

    }

});

// ============================
// Remove Selected Resume
// ============================

removeFile.addEventListener("click", () => {

    // Clear the selected file
    resumeInput.value = "";

    // Clear displayed file information
    fileName.textContent = "";
    fileSize.textContent = "";

    // Return upload box to original state
    uploadBox.classList.remove("has-file");

});

// ============================
// Drag & Drop Resume Upload
// ============================

uploadBox.addEventListener("dragover", (event) => {

    event.preventDefault();

    uploadBox.classList.add("drag-over");

});


uploadBox.addEventListener("dragleave", () => {

    uploadBox.classList.remove("drag-over");

});


uploadBox.addEventListener("drop", (event) => {

    event.preventDefault();

    uploadBox.classList.remove("drag-over");

    const files = event.dataTransfer.files;

    if (!files || files.length === 0) {
        return;
    }

    const file = files[0];

    // Put the dropped file into the file input
    const dataTransfer = new DataTransfer();

    dataTransfer.items.add(file);

    resumeInput.files = dataTransfer.files;

    // Trigger the same logic used by normal file selection
    resumeInput.dispatchEvent(new Event("change"));

});