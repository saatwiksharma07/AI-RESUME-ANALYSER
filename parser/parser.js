// ============================================
// GO RESUME — Parser Configuration
// ============================================

const PARSER = { SECTION_TOLERANCE: 2, MAX_NAME_LINES: 8, MIN_PHONE_DIGITS: 10, MAX_PHONE_DIGITS: 15 };

// Career-neutral section vocabulary. Aliases intentionally include common
// compound headings found in real student and professional resumes.
const SECTION_HEADINGS = {
    summary: ["summary","professional summary","profile","professional profile","career objective","career summary","objective","about me","about"],
    education: ["education","educational qualifications","academic qualifications","academic background","educational background","qualifications","qualification","academic details"],
    experience: ["experience","work experience","professional experience","employment history","work history","career history","professional background","internship","internships","internship experience","employment"],
    skills: ["skills","technical skills","key skills","core skills","core competencies","competencies","skills & expertise","skills and expertise","areas of expertise","area of expertise","technical proficiency","technical proficiencies","professional skills","key competencies","expertise","tools & technologies","tools and technologies","technical competencies"],
    projects: ["projects","selected projects","academic projects","academic project","personal projects","professional projects","key projects","major projects","project experience","project work"],
    certifications: ["certifications","certificates","certification","licenses","licences","professional certifications","courses & certifications","courses and certifications","achievements & certifications","achievements and certifications","awards & certifications","awards and certifications"],
    achievements: ["achievements","awards","honors","honours","awards and achievements","personal awards & achievements","personal awards and achievements","team awards & achievements","team awards and achievements","achievements & certifications","achievements and certifications","accomplishments","recognition"],
    positions: ["positions of responsibility","position of responsibility","positions of responsibility & leadership","positions of responsibility and leadership","leadership","leadership experience","leadership roles","positions"],
    languages: ["languages","language","languages known","language proficiency"],
    interests: ["interests","hobbies","other interests and activities","other interests & activities","activities","extra curricular activities","extracurricular activities","co-curricular activities"]
};

const ALL_SECTION_HEADINGS = Object.values(SECTION_HEADINGS).flat();

function reconstructPdfLines(items){
    const rows=[];
    (items||[]).forEach(item=>{
        if(!Array.isArray(item?.transform)||!Number.isFinite(item.transform[4])||!Number.isFinite(item.transform[5]))return;
        // PDF.js may insert a synthetic whitespace item with a width that
        // spans the entire column gutter. Exclude those from geometry and
        // join the remaining text runs with spaces below.
        if(!String(item.str||"").trim())return;
        const y=Math.round(item.transform[5]);
        let row=rows.find(candidate=>Math.abs(candidate.y-y)<=PARSER.SECTION_TOLERANCE);
        if(!row){row={y,items:[]};rows.push(row);}
        row.items.push({x:item.transform[4],width:Number(item.width)||0,text:String(item.str||"")});
    });
    rows.sort((a,b)=>b.y-a.y);
    rows.forEach(row=>row.items.sort((a,b)=>a.x-b.x));
    const ordered=row=>row.items.map(item=>item.text).join(" ").replace(/\s+/g," ").trim();

    // Conservative two-column detection. Only split when at least four
    // different rows contain a wide, stable empty gutter between aligned
    // left and right text. A single right-aligned date/header must not
    // change the whole page's reading order.
    const all=rows.flatMap(row=>row.items);
    const minX=all.length?Math.min(...all.map(item=>item.x)):0;
    const rightStarts=[];
    for(const row of rows){
        if(row.items.length<2||row.items[0].x>minX+55)continue;
        for(let i=1;i<row.items.length;i++){
            const previous=row.items[i-1],current=row.items[i];
            const gap=current.x-(previous.x+previous.width);
            if(gap>=85&&current.x-minX>=190){
                rightStarts.push(current.x);
                break;
            }
        }
    }
    if(rightStarts.length>=4&&Math.max(...rightStarts)-Math.min(...rightStarts)<=32){
        const divider=Math.min(...rightStarts)-25;
        const linesFor=rightColumn=>rows.map(row=>row.items.filter(item=>(item.x>=divider)===rightColumn)
            .map(item=>item.text).join(" ").replace(/\s+/g," ").trim()).filter(Boolean);
        return [...linesFor(false),...linesFor(true)].join("\n");
    }

    return rows.map(ordered).filter(Boolean).join("\n");
}
function cleanResumeText(text){return String(text||"").replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();}
function normalizeResumeLines(text){return cleanResumeText(text).split("\n").map(line=>line.replace(/\s+/g," ").trim()).filter(Boolean);}

function normalizeHeading(line){
    return String(line||"")
        .toLowerCase()
        .replace(/^[\s:|•●▪◦\-_=]+/,"")
        .replace(/[&]/g," and ")
        .replace(/[:|•\-_=]+/g," ")
        .replace(/\s+/g," ")
        .trim();
}

function escapeRegex(value){return String(value||"").replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}

// Prefer the most specific/longest heading. A section heading must either be
// the whole line or be followed by explicit heading punctuation. This avoids
// treating normal resume text such as "experience in..." as a new section.
function getHeadingMatch(line, headings = ALL_SECTION_HEADINGS){
    const raw = String(line||"").trim();
    const normalized = normalizeHeading(raw);
    const ordered = [...headings].sort((a,b)=>normalizeHeading(b).length-normalizeHeading(a).length);
    for(const heading of ordered){
        const h = normalizeHeading(heading);
        if(normalized===h) return heading;
        // Match only an explicit heading separator and compare its normalized
        // prefix. Raw "Skills & Expertise" differs from normalized "skills and
        // expertise"; comparing normalized components fixes that variant.
        const inlineHeading = raw.replace(/^[\s•●▪◦]+/, "").match(/^(.+?)\s*[:|–—-]\s*(.+)$/);
        if(inlineHeading && normalizeHeading(inlineHeading[1]) === h) return heading;
    }
    return null;
}

function isHeading(line,headings){
    return Boolean(getHeadingMatch(line, headings));
}

// Some resumes use nested headings inside a parent section. For example,
// "Personal Awards & Achievements" and "Team Awards & Achievements" belong
// to the parent Achievements section; they must not terminate it.
function isNestedHeadingForParent(line, sectionName){
    const normalized = normalizeHeading(line);
    if(sectionName === "achievements"){
        return /^(personal|team) awards and achievements(?: |$)/i.test(normalized);
    }
    if(sectionName === "certifications"){
        return /^(personal|professional|technical) (certifications|certificates)(?: |$)/i.test(normalized);
    }
    return false;
}

function getSectionLines(text,sectionName){
    const lines=normalizeResumeLines(text),headings=SECTION_HEADINGS[sectionName];
    if(!headings)return[];
    let startIndex=-1;
    let matchedHeading=null;

    for(let i=0;i<lines.length;i++){
        const match=getHeadingMatch(lines[i],headings);
        if(match){startIndex=i;matchedHeading=match;break;}
    }
    if(startIndex===-1)return[];

    const sectionLines=[];
    const headingLine=lines[startIndex];
    // Preserve the exact original capitalization, commas and special
    // characters following inline headings such as "Skills: C++, Python".
    // normalizeHeading() removes punctuation, which previously turned an
    // inline comma-separated skill list into a single unusable skill.
    const inline=headingLine.replace(/^[\s•●▪◦]+/, "").match(/^(.+?)\s*[:|–—-]\s*(.+)$/);
    // Preserve the exact inline value, but only for the matched section
    // heading, never for punctuation elsewhere in the line.
    if(inline && matchedHeading &&
       normalizeHeading(inline[1]) === normalizeHeading(matchedHeading) &&
       inline[2].trim()) sectionLines.push(inline[2].trim());

    for(let i=startIndex+1;i<lines.length;i++){
        const currentLine=lines[i].trim();

        if(isNestedHeadingForParent(currentLine,sectionName)){
            sectionLines.push(currentLine);
            continue;
        }

        // Skills often contain category labels that look like headings but
        // are part of the same Skills section.
        if(sectionName==="skills"&&/^(?:[•●▪◦*]|[-–—])?\s*(?:languages|programming languages|frameworks(?:\s*(?:&|and)\s*backend)?|ai\s*(?:&|and)\s*machine learning|machine learning|libraries|databases(?:\s*(?:&|and)\s*deployment)?|relevant coursework|coursework|tools|technologies|software|platforms|cloud platforms)\s*:/i.test(currentLine)){
            sectionLines.push(currentLine);
            continue;
        }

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
