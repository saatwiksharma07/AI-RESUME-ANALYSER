// ============================================
// Experience Parser v3
// Part 1 - Constants & Utilities
// ============================================

const EXPERIENCE = {
    MAX_HEADER_LINES: 4,
    MAX_DESCRIPTION_LINES: 25,
    MIN_COMPANY_LENGTH: 2,
    MIN_ROLE_LENGTH: 2
};
// ============================================
// Months
// ============================================
const MONTH_PATTERN =
"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
// ============================================
// Date Patterns
// ============================================

const DATE_PATTERNS = [new RegExp(
`\\b${MONTH_PATTERN}\\s+\\d{4}\\b`,
"i"
),

/\b(?:19|20)\d{2}\b/,
/\b\d{1,2}[\/.-]\d{4}\b/,
/\b\d{1,2}[\/.-]\d{1,2}[\/.-](?:19|20)\d{2}\b/
];

// ============================================
// Date Range
// ============================================

const DATE_RANGE_REGEX = new RegExp(

`(?:${MONTH_PATTERN}\\s+\\d{4}|\\d{1,2}[\\/.-]\\d{4}|(?:19|20)\\d{2})
\\s*
(?:-|–|—|to)
\\s*
(?:${MONTH_PATTERN}\\s+\\d{4}|\\d{1,2}[\\/.-]\\d{4}|(?:19|20)\\d{2}|present|current|ongoing|till\\s*date)`,

"ix"

);

// ============================================
// Current Job Keywords
// ============================================

const CURRENT_KEYWORDS = [

"present",

"current",

"ongoing",

"till date",

"till now",

"now"

];

// ============================================
// Employment Types
// ============================================

const EMPLOYMENT_TYPES = [

"intern",

"internship",

"freelance",

"contract",

"consultant",

"part-time",

"part time",

"full-time",

"full time",

"temporary",

"apprentice",

"trainee"

];

// ============================================
// Common Job Titles
// ============================================

const JOB_TITLES = [

"software engineer",

"software developer",

"web developer",

"frontend developer",

"backend developer",

"full stack developer",

"data analyst",

"data scientist",

"machine learning engineer",

"ai engineer",

"python developer",

"java developer",

"android developer",

"ios developer",

"devops engineer",

"cloud engineer",

"research assistant",

"graduate engineer",

"project engineer",

"associate",

"intern",

"trainee",

"manager",

"team lead",

"technical lead",

"product manager",

"business analyst",

"qa engineer",

"test engineer",

"designer",

"ui designer",

"ux designer"

];

// ============================================
// Utility Functions
// ============================================

function normalizeSpaces(text){

    return text

        .replace(/\u00A0/g," ")

        .replace(/\s+/g," ")

        .trim();

}

function cleanValue(value){

    if(!value) return "";

    return normalizeSpaces(

        value.replace(/^[|,•\-–— ]+/,"")

             .replace(/[|,•\-–— ]+$/,"")

    );

}

function isEmpty(line){

    return !line || !line.trim();

}

function isBullet(line){

    return /^[•●▪◦■◆►➤\-*]\s*/.test(line.trim());

}

function removeBullet(line){

    return line.replace(/^[•●▪◦■◆►➤\-*]\s*/,"").trim();

}

// ============================================
// Date Helpers
// ============================================

function containsDate(text){

    if(!text) return false;

    return DATE_PATTERNS.some(regex=>regex.test(text));

}

function extractDuration(text){

    const match=text.match(DATE_RANGE_REGEX);

    return match ? normalizeSpaces(match[0]) : "";

}

function splitDuration(duration){

    if(!duration){

        return{

            startDate:"",

            endDate:"",

            current:false

        };

    }

    const parts=duration.split(/\s*(?:-|–|—|to)\s*/i);

    const startDate=parts[0]||"";

    const endDate=parts[1]||"";

    return{

        startDate,

        endDate,

        current:CURRENT_KEYWORDS.some(

            keyword=>endDate.toLowerCase().includes(keyword)

        )

    };

}

// ============================================
// String Helpers
// ============================================

function hasCompanyConnector(text){

    return /\b(at|@)\b/i.test(text);

}

function splitHeader(text){

    return text

        .split(/\||@|\bat\b|•|▪|●|–|-|,/i)

        .map(cleanValue)

        .filter(Boolean);

}

function isLikelyLocation(text){

    if(!text) return false;

    return /,/.test(text)

        || /\b(remote|hybrid|onsite|india|usa|uk|canada|germany|australia)\b/i.test(text);

}

function detectEmploymentType(text){

    const lower=text.toLowerCase();

    for(const type of EMPLOYMENT_TYPES){

        if(lower.includes(type)){

            return type;

        }

    }

    return "full-time";

}

// ============================================
// Experience Header Detection
// Part 2
// ============================================

// Common company suffixes

const COMPANY_SUFFIXES = [

    "inc",

    "corp",

    "corporation",

    "ltd",

    "limited",

    "llc",

    "technologies",

    "technology",

    "solutions",

    "systems",

    "software",

    "consulting",

    "services",

    "private",

    "pvt",

    "group",

    "labs",

    "studio",

    "company"

];

// ============================================
// Header Detection
// ============================================

function looksLikeExperienceHeader(line){

    if(isEmpty(line)) return false;

    line=normalizeSpaces(line);

    if(isBullet(line)) return false;

    if(line.length>120) return false;

    if(containsDate(line)) return true;

    const lower=line.toLowerCase();

    for(const title of JOB_TITLES){

        if(lower.includes(title)){

            return true;

        }

    }

    return false;

}

// ============================================
// Company Detection
// ============================================

function scoreCompany(text){

    if(!text) return 0;

    text=text.toLowerCase();

    let score=0;

    for(const suffix of COMPANY_SUFFIXES){

        if(text.includes(suffix))

            score+=5;

    }

    if(/[A-Z][A-Za-z]/.test(text))

        score+=2;

    if(text.split(" ").length<=5)

        score+=2;

    return score;

}

// ============================================
// Role Detection
// ============================================

function scoreRole(text){

    if(!text)

        return 0;

    const lower=text.toLowerCase();

    let score=0;

    for(const role of JOB_TITLES){

        if(lower.includes(role))

            score+=10;

    }

    if(lower.includes("engineer"))

        score+=4;

    if(lower.includes("developer"))

        score+=4;

    if(lower.includes("intern"))

        score+=4;

    if(lower.includes("manager"))

        score+=4;

    if(lower.includes("analyst"))

        score+=4;

    return score;

}

// ============================================
// Extract Company
// ============================================

function detectCompany(parts){

    if(!parts.length)

        return "";

    let best="";

    let bestScore=-1;

    for(const part of parts){

        const score=scoreCompany(part);

        if(score>bestScore){

            bestScore=score;

            best=part;

        }

    }

    if(best)

        return cleanValue(best);

    return cleanValue(parts[0]);

}

// ============================================
// Extract Role
// ============================================

function detectRole(parts){

    if(!parts.length)

        return "";

    let best="";

    let bestScore=-1;

    for(const part of parts){

        const score=scoreRole(part);

        if(score>bestScore){

            bestScore=score;

            best=part;

        }

    }

    if(best)

        return cleanValue(best);

    if(parts.length>1)

        return cleanValue(parts[1]);

    return "";

}

// ============================================
// Extract Location
// ============================================

function detectLocation(parts){

    for(const part of parts){

        if(isLikelyLocation(part))

            return cleanValue(part);

    }

    return "";

}

// ============================================
// Parse Header
// ============================================

function parseExperienceHeader(headerLines){

    const header=

        normalizeSpaces(

            headerLines.join(" ")

        );

    const duration=

        extractDuration(header);

    const dateInfo=

        splitDuration(duration);

    const cleanHeader=

        cleanValue(

            header.replace(duration,"")

        );

    const parts=

        splitHeader(cleanHeader);

    const company=

        detectCompany(parts);

    const role=

        detectRole(parts);

    const location=

        detectLocation(parts);

    const employmentType=

        detectEmploymentType(cleanHeader);

    return{

        company,

        role,

        location,

        duration,

        startDate:dateInfo.startDate,

        endDate:dateInfo.endDate,

        current:dateInfo.current,

        employmentType,

        description:""

    };

}

// ============================================
// Header Merge
// ============================================

function collectHeader(lines,start){

    const header=[];

    let index=start;

    while(

        index<lines.length &&

        header.length<EXPERIENCE.MAX_HEADER_LINES

    ){

        const line=normalizeSpaces(lines[index]);

        if(isEmpty(line))

            break;

        header.push(line);

        if(containsDate(line))

            break;

        index++;

    }

    return{

        header,

        next:index

    };

}

// ============================================
// Experience Parser Engine
// Part 3
// ============================================

function createEmptyJob(){

    return{

        company:"",

        role:"",

        location:"",

        startDate:"",

        endDate:"",

        duration:"",

        current:false,

        employmentType:"",

        description:""

    };

}

// ============================================
// Description Builder
// ============================================

function appendDescription(job,line){

    if(!job) return;

    if(isEmpty(line)) return;

    line=removeBullet(line);

    if(!line) return;

    if(job.description.length){

        job.description+=" ";

    }

    job.description+=line;

}

// ============================================
// Validate Job
// ============================================

function isValidJob(job){

    if(!job)

        return false;

    if(

        job.company ||

        job.role ||

        job.duration ||

        job.description

    ){

        return true;

    }

    return false;

}

// ============================================
// Main Parser
// ============================================

function extractExperience(text){

    const lines=getSectionLines(text,"experience");

    if(!lines.length)

        return [];

    const jobs=[];

    let currentJob=null;

    let i=0;

    while(i<lines.length){

        let line=normalizeSpaces(lines[i]);

        if(isEmpty(line)){

            i++;

            continue;

        }

        // --------------------------
        // New Experience Header
        // --------------------------

        if(looksLikeExperienceHeader(line)){

            if(currentJob && isValidJob(currentJob)){

                currentJob.description=

                    normalizeSpaces(currentJob.description);

                jobs.push(currentJob);

            }

            const result=

                collectHeader(lines,i);

            currentJob=

                parseExperienceHeader(result.header);

            i=result.next+1;

            continue;

        }

        // --------------------------
        // Description
        // --------------------------

        if(currentJob){

            appendDescription(

                currentJob,

                line

            );

        }

        i++;

    }

    if(currentJob && isValidJob(currentJob)){

        currentJob.description=

            normalizeSpaces(

                currentJob.description

            );

        jobs.push(currentJob);

    }

    return cleanExperienceRecords(jobs);

}

// ============================================
// Experience Cleanup
// Part 4
// ============================================

// ============================================
// Remove Duplicate Jobs
// ============================================

function removeDuplicateJobs(jobs){

    const seen = new Set();

    return jobs.filter(job=>{

        const key=(

            job.company.toLowerCase()+"|"+

            job.role.toLowerCase()+"|"+

            job.duration.toLowerCase()

        );

        if(seen.has(key)){

            return false;

        }

        seen.add(key);

        return true;

    });

}

// ============================================
// Swap Company & Role
// ============================================

function fixCompanyRole(job){

    if(!job.company || !job.role)

        return job;

    const companyScore=scoreCompany(job.company);

    const roleScore=scoreRole(job.role);

    const reverseCompanyScore=scoreCompany(job.role);

    const reverseRoleScore=scoreRole(job.company);

    if(

        reverseCompanyScore>companyScore &&

        reverseRoleScore>roleScore

    ){

        const temp=job.company;

        job.company=job.role;

        job.role=temp;

    }

    return job;

}

// ============================================
// Description Cleanup
// ============================================

function cleanDescription(text){

    if(!text)

        return "";

    return normalizeSpaces(

        text

            .replace(/\s+\./g,".")

            .replace(/\s+,/g,",")

            .replace(/\s+;/g,";")

            .replace(/\s+:/g,":")

    );

}

// ============================================
// Job Validation
// ============================================

function validateJob(job){

    if(!job)

        return false;

    if(

        !job.company &&

        !job.role &&

        !job.description

    ){

        return false;

    }

    if(

        job.company.length<EXPERIENCE.MIN_COMPANY_LENGTH &&

        job.role.length<EXPERIENCE.MIN_ROLE_LENGTH

    ){

        return false;

    }

    return true;

}

// ============================================
// Sort Experience
// ============================================

function sortExperience(jobs){

    return jobs.sort((a,b)=>{

        if(a.current && !b.current)

            return -1;

        if(!a.current && b.current)

            return 1;

        return 0;

    });

}

// ============================================
// Final Cleanup
// ============================================

function cleanExperienceRecords(records){

    const cleaned=[];

    for(let job of records){

        if(!validateJob(job))

            continue;

        job.company=cleanValue(job.company);

        job.role=cleanValue(job.role);

        job.location=cleanValue(job.location);

        job.description=

            cleanDescription(

                job.description

            );

        job=fixCompanyRole(job);

        cleaned.push(job);

    }

    return sortExperience(

        removeDuplicateJobs(cleaned)

    );

}