// GO RESUME - JOB MATCH ENGINE V7
// Section-aware, explainable resume-to-JD matching.
(function () {
    "use strict";

    const TECH = [
        ["python", ["python"]], ["java", ["java"]], ["javascript", ["javascript", "js"]],
        ["typescript", ["typescript", "ts"]], ["c++", ["c++", "cpp"]], ["c#", ["c#", "c sharp"]],
        ["go", ["go", "golang"]], ["rust", ["rust"]], ["php", ["php"]], ["sql", ["sql"]],
        ["html", ["html", "html5"]], ["css", ["css", "css3"]], ["react", ["react", "reactjs", "react.js"]],
        ["next.js", ["next.js", "nextjs", "next js"]], ["node.js", ["node.js", "nodejs", "node js"]],
        ["express", ["express", "expressjs"]], ["fastapi", ["fastapi"]], ["django", ["django"]],
        ["flask", ["flask"]], ["spring", ["spring", "spring boot"]], ["angular", ["angular"]],
        ["vue", ["vue", "vue.js", "vuejs"]], ["tailwind", ["tailwind", "tailwind css"]],
        ["docker", ["docker"]], ["kubernetes", ["kubernetes", "k8s"]], ["aws", ["aws", "amazon web services"]],
        ["azure", ["azure", "microsoft azure"]], ["gcp", ["gcp", "google cloud"]], ["mongodb", ["mongodb", "mongo db"]],
        ["postgresql", ["postgresql", "postgres"]], ["mysql", ["mysql"]], ["redis", ["redis"]],
        ["git", ["git"]], ["github", ["github"]], ["tensorflow", ["tensorflow"]], ["pytorch", ["pytorch"]],
        ["scikit-learn", ["scikit-learn", "scikit learn"]], ["pandas", ["pandas"]], ["numpy", ["numpy"]],
        ["opencv", ["opencv"]], ["nlp", ["nlp", "natural language processing"]],
        ["llm", ["llm", "llms", "large language model", "large language models"]],
        ["rag", ["rag", "retrieval augmented generation", "retrieval-augmented generation"]], ["faiss", ["faiss"]],
        ["machine learning", ["machine learning", "machine-learning"]], ["deep learning", ["deep learning"]],
        ["generative ai", ["generative ai", "generative artificial intelligence"]],
        ["rest api", ["rest api", "rest apis", "restful api", "restful apis"]], ["graphql", ["graphql"]],
        ["linux", ["linux"]], ["firebase", ["firebase"]], ["vercel", ["vercel"]]
    ];

    const SOFT = ["communication", "leadership", "teamwork", "collaboration", "problem solving", "analytical", "adaptability", "time management", "presentation", "interpersonal"];
    const STOP = new Set(["the","and","for","with","from","that","this","you","your","are","our","will","have","has","their","they","them","into","using","used","work","working","role","team","job","candidate","experience","years","year","strong","good","excellent","looking","ability","skills","knowledge","including","such","must","should","responsible","responsibilities","required","preferred","about","join","company","position","development","develop","build","based","also","across","within","through","provide","support","ensure","least","plus","like","would","could","able","well","we","may","can","who","what","where","when","how","need","needs","seeking"]);

    const arr = value => Array.isArray(value) ? value : (value ? [value] : []);
    const norm = value => String(value || "").toLowerCase().replace(/[+#.]/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const tokens = value => norm(value).split(" ").filter(Boolean);

    function contains(text, term) {
        if (!text || !term) return false;
        const raw = String(text).toLowerCase();
        if (term === "c++") return /(^|[^a-z0-9])c\s*\+\s*\+([^a-z0-9]|$)/i.test(raw);
        if (term === "c#") return /(^|[^a-z0-9])c\s*#([^a-z0-9]|$)/i.test(raw);
        if (term === "go") return /(^|[^a-z0-9])go([^a-z0-9]|$)/i.test(raw) || /\bgolang\b/i.test(raw);
        const n = norm(raw), t = norm(term);
        return new RegExp("(^|[^a-z0-9])" + String(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z0-9]|$)", "i").test(raw) || n.includes(" " + t + " ");
    }

    function fieldText(value) {
        if (typeof value === "string") return value;
        if (!value || typeof value !== "object") return "";
        return [value.title,value.name,value.role,value.company,value.degree,value.institution,value.field,value.description,value.duration,value.date,value.dates,...arr(value.technologies)].filter(Boolean).join(" ");
    }
    function corpus(resume, fields) { return fields.flatMap(f => arr(resume[f])).map(fieldText).filter(Boolean).join(" "); }
    function getResume() {
        const live = window.resumeData && typeof window.resumeData === "object" ? window.resumeData : {};
        const captured = window.getCapturedResumeForJobMatch ? window.getCapturedResumeForJobMatch() : {};
        const merged = { ...captured, ...live };
        ["skills","experience","projects","education","certifications","achievements","languages"].forEach(k => merged[k] = arr(live[k]?.length ? live[k] : captured[k]));
        return merged;
    }
    function allResumeText(r) { return [r.summary,r.name,r.email,r.phone,r.linkedin,r.github,corpus(r,["skills","languages","certifications","achievements","education","experience","projects"])].filter(Boolean).join(" "); }
    function aliasesFor(name) { return TECH.find(x => x[0] === name)?.[1] || [name]; }
    function detectTechnologies(text) { return TECH.filter(([,a]) => a.some(x => contains(text,x))).map(([n]) => n); }

    // The important V7 fix: a requirement section remains active until another
    // requirement section starts, so list items inherit Required/Preferred.
    function classifyHeader(line) {
        const s = String(line || "").replace(/^[-*•\d.)\s]+/, "").trim();
        if (/^(required|required qualifications|required skills|must have|minimum qualifications|requirements?)\s*:?[\s-]*$/i.test(s) || /^(required|required qualifications|required skills)\b/i.test(s)) return "required";
        if (/^(preferred|preferred qualifications|nice to have|bonus|plus)\s*:?[\s-]*$/i.test(s) || /^(preferred|preferred qualifications|nice to have)\b/i.test(s)) return "preferred";
        if (/^(responsibilities|what you.?ll do|what you will do|about the role|description|education)\s*:?[\s-]*$/i.test(s)) return "neutral";
        return null;
    }

    function extractRequirements(jobText) {
        const lines = String(jobText || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        let section = "neutral";
        const requiredText = [], preferredText = [], neutralText = [];
        for (const line of lines) {
            const header = classifyHeader(line);
            if (header !== null) { section = header; if (header === "required") requiredText.push(line); else if (header === "preferred") preferredText.push(line); else neutralText.push(line); continue; }
            if (section === "required") requiredText.push(line);
            else if (section === "preferred") preferredText.push(line);
            else neutralText.push(line);
        }

        const technologies = detectTechnologies(jobText).map(name => ({
            name,
            priority: contains(requiredText.join(" "), name) ? "required" : contains(preferredText.join(" "), name) ? "preferred" : "neutral"
        }));

        // Also catch inline requirements such as "React and Node.js required".
        const requiredInline = lines.filter(l => /\b(required|must have|mandatory)\b/i.test(l)).join(" ");
        const preferredInline = lines.filter(l => /\b(preferred|nice to have|bonus|optional)\b/i.test(l)).join(" ");
        technologies.forEach(t => {
            if (contains(requiredInline, t.name)) t.priority = "required";
            else if (t.priority === "neutral" && contains(preferredInline, t.name)) t.priority = "preferred";
        });

        const frequency = {};
        tokens(jobText).forEach(word => { if (!STOP.has(word) && word.length >= 4 && !/^\d+$/.test(word)) frequency[word] = (frequency[word] || 0) + 1; });
        const keywords = Object.entries(frequency).sort((a,b) => b[1] - a[1]).slice(0,30).map(([w]) => w);
        const years = [...String(jobText).matchAll(/(\d+)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:relevant\s+|professional\s+|industry\s+)?experience/gi)].map(m => Number(m[1]));
        const educationRequired = /\b(bachelor'?s?|master'?s?|b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|bca|mca|degree|diploma|computer science|information technology)\b/i.test(jobText);
        const softSkills = SOFT.filter(s => contains(jobText,s));
        return { technologies, keywords, requiredYears: years.length ? Math.max(...years) : null, educationRequired, softSkills, requiredText: requiredText.join(" "), preferredText: preferredText.join(" ") };
    }

    function evidenceFor(name, resume) {
        const aliases = aliasesFor(name), hit = text => aliases.some(a => contains(text,a));
        const skill = hit(corpus(resume,["skills"]));
        const experience = hit(corpus(resume,["experience"]));
        const project = hit(corpus(resume,["projects"]));
        const general = hit(allResumeText(resume));
        return { name, level: experience || project ? "demonstrated" : skill || general ? "mentioned" : "missing", experience, project, skill };
    }
    function extractResumeYears(r) {
        const text = corpus(r,["experience"]);
        const direct = [...text.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/gi)].map(m => Number(m[1]));
        if (direct.length) return Math.max(...direct);
        let months = 0;
        arr(r.experience).forEach(item => { const s=fieldText(item), y=s.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i), m=s.match(/(\d+)\s*(?:months?|mos?)/i); if(y) months += Number(y[1])*12; else if(m) months += Number(m[1]); });
        return months ? Math.round(months / 12 * 10) / 10 : null;
    }
    function educationMatch(jobText,r) { if (!/\b(bachelor|master|b\.tech|m\.tech|bca|mca|degree|diploma|computer science|information technology)\b/i.test(jobText)) return 50; return arr(r.education).length ? 100 : 0; }
    function keywordScore(req,r) { const text=allResumeText(r), matched=req.keywords.filter(k=>contains(text,k)); return {score:req.keywords.length?Math.round(matched.length/req.keywords.length*100):50,matched}; }

    function calculateJobMatch(jobText, resume) {
        const req=extractRequirements(jobText), evidence=req.technologies.map(x=>({...x,...evidenceFor(x.name,resume)}));
        const required=evidence.filter(x=>x.priority==="required"), preferred=evidence.filter(x=>x.priority==="preferred"), neutral=evidence.filter(x=>x.priority==="neutral");
        const weighted=list=>list.length?Math.round(list.reduce((s,x)=>s+(x.level==="demonstrated"?100:x.level==="mentioned"?60:0),0)/list.length):50;
        const requiredTechScore=weighted(required), preferredTechScore=weighted(preferred), neutralTechScore=weighted(neutral);
        const technicalScore=Math.round(requiredTechScore*.60+preferredTechScore*.20+neutralTechScore*.20);
        const expText=corpus(resume,["experience"]), projectText=corpus(resume,["projects"]);
        const expTech=req.technologies.filter(t=>contains(expText,t.name)).length, projectTech=req.technologies.filter(t=>contains(projectText,t.name)).length;
        const experienceRelevance=req.technologies.length?Math.round(expTech/req.technologies.length*100):(expText?70:0);
        const projectRelevance=req.technologies.length?Math.round(projectTech/req.technologies.length*100):(projectText?70:0);
        const kw=keywordScore(req,resume), resumeYears=extractResumeYears(resume);
        const experienceRequirementScore=req.requiredYears==null?(resumeYears==null?50:100):resumeYears==null?0:Math.min(100,Math.round(resumeYears/req.requiredYears*100));
        const educationScore=educationMatch(jobText,resume), resumeText=allResumeText(resume), softMatched=req.softSkills.filter(s=>contains(resumeText,s)), softScore=req.softSkills.length?Math.round(softMatched.length/req.softSkills.length*100):50;
        const g=window.latestATSResult?.githubAnalysis,l=window.linkedinEvidence;
        const github=Boolean(g?.available&&g?.verified!==false)?Math.round(Math.min(100,Math.max(0,(Number(g.score)||0)/Math.max(1,Number(g.maxScore)||15)*100))):0;
        const linkedin=Boolean(l?.available&&l?.verified!==false)?Math.round(Math.min(100,Math.max(0,(Number(l.score)||0)/Math.max(1,Number(l.maxScore)||10)*100))):0;
        const score=Math.round(technicalScore*.40+experienceRelevance*.15+projectRelevance*.10+experienceRequirementScore*.10+educationScore*.07+kw.score*.10+softScore*.03+github*.03+linkedin*.02);
        const recommendations=[];
        evidence.filter(x=>x.level==="missing"&&x.priority==="required").slice(0,8).forEach(x=>recommendations.push(`Missing required skill: ${x.name}. Add truthful evidence in Skills, Experience or Projects if you have it.`));
        evidence.filter(x=>x.level==="missing"&&x.priority!=="required").slice(0,5).forEach(x=>recommendations.push(`Consider strengthening evidence for ${x.name} if it is relevant to your background.`));
        if(req.requiredYears!=null&&experienceRequirementScore<100) recommendations.push(`The job asks for about ${req.requiredYears}+ years of experience; your parsed resume shows ${resumeYears==null?"no clear duration":`about ${resumeYears} years`}.`);
        if(experienceRelevance<60&&arr(resume.experience).length) recommendations.push("Make relevant experience bullets explicitly mention the job's technologies, responsibilities and measurable outcomes.");
        if(projectRelevance<60&&arr(resume.projects).length) recommendations.push("Highlight projects that use the job's required stack and explain what you built, deployed or improved.");
        if(kw.score<60) recommendations.push("Use important job terminology naturally where it truthfully describes your existing work; avoid keyword stuffing.");
        if(educationScore===0) recommendations.push("Add your relevant education details if you meet the job's education requirement.");
        return { score:Math.max(0,Math.min(100,score)), maxScore:100, requirements:req, technologies:evidence, matchedKeywords:kw.matched, missingTechnologies:evidence.filter(x=>x.level==="missing").map(x=>x.name), requiredMissing:required.filter(x=>x.level==="missing").map(x=>x.name), breakdown:{technicalEvidence:technicalScore,requiredSkills:requiredTechScore,preferredSkills:preferredTechScore,experienceRelevance,projectRelevance,experienceRequirement:experienceRequirementScore,education:educationScore,keywordCoverage:kw.score,softSkills:softScore,githubEvidence:github,linkedinEvidence:linkedin}, categoryScores:{experience:experienceRequirementScore,education:educationScore,softSkills:softScore}, evidenceStatus:{github:github>0,linkedin:linkedin>0}, resumeYears, requiredYears:req.requiredYears, counts:{requiredTechnologies:required.length,preferredTechnologies:preferred.length,neutralTechnologies:neutral.length,demonstrated:evidence.filter(x=>x.level==="demonstrated").length,mentioned:evidence.filter(x=>x.level==="mentioned").length,missing:evidence.filter(x=>x.level==="missing").length,matchedKeywords:kw.matched.length,totalKeywords:req.keywords.length}, recommendations:[...new Set(recommendations)] };
    }

    function escapeHTML(v){return String(v||"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c]));}
    function render(result){
        const panel=document.getElementById("jobMatchResult"); if(!panel)return;
        const rows=result.technologies.length?result.technologies.map(item=>{
            const priority=item.priority==="required"?"Required":item.priority==="preferred"?"Preferred":"Other detected";
            const status=item.level==="demonstrated"?"Demonstrated":item.level==="mentioned"?"Mentioned":"Missing";
            return `<div class="job-match-row" style="display:flex;align-items:center;justify-content:space-between;gap:20px;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span style="display:flex;align-items:center;gap:12px;min-width:0"><b style="font-size:16px;text-transform:capitalize">${escapeHTML(item.name)}</b><small style="opacity:.65;font-size:12px;white-space:nowrap">${priority}</small></span><strong class="status-${item.level}" style="white-space:nowrap">${status}</strong></div>`;
        }).join(""):"<p class=\"job-match-muted\">No recognized technical requirements were detected.</p>";
        const missing=result.missingTechnologies.length?result.missingTechnologies.map(escapeHTML).join(", "):"None detected";
        const recs=result.recommendations.length?`<ul>${result.recommendations.map(x=>`<li>${escapeHTML(x)}</li>`).join("")}</ul>`:"<p class=\"job-match-muted\">No major improvements detected.</p>";
        panel.innerHTML=`<div class="job-match-score">${result.score}<span>/100</span></div><p class="job-match-label">Job Match Score</p><div class="job-match-summary"><span>${result.counts.requiredTechnologies} required</span><span>${result.counts.preferredTechnologies} preferred</span><span>${result.counts.demonstrated} demonstrated</span><span>${result.counts.missing} missing</span></div><div class="job-match-grid"><div><strong>${result.breakdown.technicalEvidence}%</strong><span>Technical Fit · 40%</span></div><div><strong>${result.breakdown.experienceRelevance}%</strong><span>Experience Relevance · 15%</span></div><div><strong>${result.breakdown.projectRelevance}%</strong><span>Projects · 10%</span></div><div><strong>${result.breakdown.experienceRequirement}%</strong><span>Experience Requirement · 10%</span></div><div><strong>${result.breakdown.education}%</strong><span>Education · 7%</span></div><div><strong>${result.breakdown.keywordCoverage}%</strong><span>Keywords · 10%</span></div><div><strong>${result.breakdown.softSkills}%</strong><span>Soft Skills · 3%</span></div><div><strong>${result.breakdown.githubEvidence}%</strong><span>GitHub Evidence · 3%</span></div></div><h4>Missing Skills</h4><p class="job-match-muted">${missing}</p><h4>Technical Requirements</h4>${rows}<h4>What to improve</h4>${recs}`;
        panel.classList.add("visible");
    }
    function setup(){
        const button=document.getElementById("jobMatchBtn"),input=document.getElementById("jobDescriptionInput"),status=document.getElementById("jobMatchStatus");
        if(!button||!input||button.dataset.v7Bound==="true")return;
        button.dataset.v7Bound="true";
        button.addEventListener("click",()=>{const text=input.value.trim(),resume=getResume();if(!text){if(status)status.textContent="Paste a job description first.";return;}const hasResume=arr(resume.skills).length||arr(resume.projects).length||arr(resume.experience).length||arr(resume.education).length||resume.name;if(!hasResume){if(status)status.textContent="Analyze a resume first, then run the job match.";return;}const result=calculateJobMatch(text,resume);window.latestJobMatchResult=result;render(result);if(status)status.textContent=`Job match calculated: ${result.score}/100 from resume/JD evidence.`;});
    }
    window.calculateJobMatchV7=calculateJobMatch;
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup);else setup();
})();
