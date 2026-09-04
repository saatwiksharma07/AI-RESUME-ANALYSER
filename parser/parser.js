// ============================================
// GO RESUME — Parser Configuration
// ============================================

const PARSER = { SECTION_TOLERANCE: 2, MAX_NAME_LINES: 8, MIN_PHONE_DIGITS: 10, MAX_PHONE_DIGITS: 15 };

// Broad, career-neutral section vocabulary. A resume does not need to use
// the exact word "Projects" or "Skills" for GO RESUME to recognize it.
const SECTION_HEADINGS = {
    summary: ["summary","professional summary","profile","professional profile","career objective","career summary","objective","about me","about"],
    education: ["education","educational qualifications","academic qualifications","academic background","educational background","qualifications","qualification","academic details"],
    experience: ["experience","work experience","professional experience","employment history","work history","career history","professional background","internship","internships","internship experience","employment"],
    skills: ["skills","technical skills","key skills","core skills","core competencies","competencies","skills & expertise","skills and expertise","areas of expertise","area of expertise","technical proficiency","technical proficiencies","professional skills","key competencies","expertise","tools & technologies","tools and technologies","technical competencies"],
    projects: ["projects","selected projects","academic projects","academic project","personal projects","professional projects","key projects","major projects","project experience","project work"],
    certifications: ["certifications","certificates","certification","licenses","licences","professional certifications","courses & certifications","courses and certifications","achievements & certifications","achievements and certifications","awards & certifications","awards and certifications"],
    achievements: ["achievements","awards","honors","honours","awards and achievements","personal awards & achievements","team awards & achievements","achievements & certifications","achievements and certifications","accomplishments","recognition"],
    positions: ["positions of responsibility","position of responsibility","positions of responsibility & leadership","positions of responsibility and leadership","leadership","leadership experience","leadership roles","positions","responsibilities"],
    languages: ["languages","language","languages known","language proficiency"],
    interests: ["interests","hobbies","other interests and activities","activities","extra curricular activities","extracurricular activities","co-curricular activities"]
};

const ALL_SECTION_HEADINGS = Object.values(SECTION_HEADINGS).flat();

function reconstructPdfLines(items){
    const rows=[];
    items.forEach(item=>{const y=Math.round(item.transform[5]);let row=rows.find(candidate=>Math.abs(candidate.y-y)<=PARSER.SECTION_TOLERANCE);if(!row){row={y,items:[]};rows.push(row);}row.items.push({x:item.transform[4],text:item.str});});
    return rows.sort((a,b)=>b.y-a.y).map(row=>row.items.sort((a,b)=>a.x-b.x).map(item=>item.text).join(" ").replace(/\s+/g," ").trim()).filter(Boolean).join("\n");
}
function cleanResumeText(text){return String(text||"").replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();}
function normalizeResumeLines(text){return cleanResumeText(text).split("\n").map(line=>line.replace(/\s+/g," ").trim()).filter(Boolean);}
function normalizeHeading(line){return String(line||"").toLowerCase().replace(/^[\s:|•●▪◦\-_=]+/g,"").replace(/[:|•\-_=]+/g," ").replace(/\s+/g," ").trim();}

function isHeading(line,headings){
    const original=String(line||"").toLowerCase().trim();
    const normalized=normalizeHeading(line);
    return headings.some(heading=>{
        const h=normalizeHeading(heading);
        return normalized===h || normalized.startsWith(h+" ") || original.startsWith(h+":") || original.startsWith(h+"-") || original.startsWith(h+"|") || original.startsWith(h+"—") || original.startsWith(h+"–");
    });
}

function getSectionLines(text,sectionName){
    const lines=normalizeResumeLines(text),headings=SECTION_HEADINGS[sectionName];
    if(!headings)return[];
    let startIndex=-1;
    for(let i=0;i<lines.length;i++){if(isHeading(lines[i],headings)){startIndex=i;break;}}
    if(startIndex===-1)return[];
    const sectionLines=[],headingLine=lines[startIndex],normalizedLine=normalizeHeading(headingLine);
    const matchedHeading=headings.find(h=>{const normalizedHeading=normalizeHeading(h);return normalizedLine===normalizedHeading||normalizedLine.startsWith(normalizedHeading+" ");});
    if(matchedHeading){const remaining=headingLine.substring(matchedHeading.length).replace(/^[:\-\s|•●▪◦]+/,"").trim();if(remaining.length)sectionLines.push(remaining);}
    for(let i=startIndex+1;i<lines.length;i++){
        const currentLine=lines[i].trim();
        // Sub-headings commonly used inside a Skills section remain part of
        // Skills instead of prematurely ending the section.
        if(sectionName==="skills"&&/^(languages|frameworks\s*&\s*backend|frameworks\s+and\s+backend|ai\s*&\s*machine\s+learning|ai\s+and\s+machine\s+learning|libraries|databases\s*&\s*deployment|databases\s+and\s+deployment|relevant\s+coursework|coursework|tools|technologies|software)\s*:/i.test(currentLine)){sectionLines.push(currentLine);continue;}
        if(isHeading(currentLine,ALL_SECTION_HEADINGS))break;
        sectionLines.push(currentLine);
    }
    return sectionLines.filter(line=>line.trim().length);
}

function uniqueRecords(records,key){const seen=new Set();return records.filter(record=>{const value=String(key(record)||"").toLowerCase().trim();if(!value||seen.has(value))return false;seen.add(value);return true;});}
function extractSummary(text){const lines=getSectionLines(text,"summary");return lines.length?lines.join(" ").replace(/\s+/g," ").trim():"";}
function extractTechnologies(text){const technologies=[];if(typeof skillsDatabase==="undefined")return technologies;skillsDatabase.forEach(skill=>{const escaped=String(skill).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");if(new RegExp(`\\b${escaped}\\b`,"i").test(text))technologies.push(skill);});return[...new Set(technologies)];}

const ParserState={originalText:"",cleanedText:"",lines:[],sections:{}};
function initializeParser(text){ParserState.originalText=text;ParserState.cleanedText=cleanResumeText(text);ParserState.lines=normalizeResumeLines(ParserState.cleanedText);ParserState.sections={};}
