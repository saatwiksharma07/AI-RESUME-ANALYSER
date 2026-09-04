// ============================================
// GO RESUME ANALYZER — ADAPTIVE SCORING ENGINE V5
// ============================================
// Scores are career-aware. GitHub, LinkedIn and projects are NOT treated
// as mandatory for every profession. The rubric changes according to the
// evidence actually present in the resume.
// ============================================

const ATS_SCORING_V3 = { resume: { contact: 5, structure: 10, summary: 10, skills: 15, experience: 20, projects: 20, achievements: 10, education: 5, certifications: 5 }, career: { experience: 25, projects: 25, skills: 15, github: 15, linkedin: 10, achievements: 5, educationCertifications: 5 } };

const GO_RESUME_PROFILE_POLICIES = {
    technology: { label:"Technology", projects:true, github:true, linkedin:true, projectWeight:20, githubWeight:15, linkedinWeight:10 },
    business: { label:"Business & Management", projects:false, github:false, linkedin:false, projectWeight:0, githubWeight:0, linkedinWeight:0 },
    culinary: { label:"Culinary & Hospitality", projects:false, github:false, linkedin:false, projectWeight:0, githubWeight:0, linkedinWeight:0 },
    design: { label:"Design & Creative", projects:true, github:false, linkedin:true, projectWeight:15, githubWeight:0, linkedinWeight:5 },
    healthcare: { label:"Healthcare", projects:false, github:false, linkedin:false, projectWeight:0, githubWeight:0, linkedinWeight:0 },
    general: { label:"General Professional", projects:false, github:false, linkedin:false, projectWeight:0, githubWeight:0, linkedinWeight:0 }
};

function scoreText(value){return value==null?"":String(value).trim();}
function scoreItems(value){return Array.isArray(value)?value:[];}
function scoreArray(value){return scoreItems(value).map(scoreText).filter(Boolean);}
function scoreJson(value){try{return JSON.stringify(value||[]).toLowerCase();}catch(_){return "";}}
function scoreWords(value){const text=scoreText(value);return text?text.split(/\s+/).filter(Boolean).length:0;}
function scoreUrl(value,host){const text=scoreText(value).toLowerCase();return !!text&&text.includes(host);}
function scoreMetric(value){const text=scoreText(value);return /\b\d+(?:\.\d+)?\s*(%|x|k|m|users?|clients?|customers?|requests?|records?|ms|seconds?|minutes?|hours?|days?|months?|projects?|tasks?)\b/i.test(text)||/\b\d+\s*\+/i.test(text);}
function scoreClamp(value,max){return Math.max(0,Math.min(max,Math.round(Number(value)||0)));}
function scoreGrade(score){if(score>=90)return"A+";if(score>=85)return"A";if(score>=75)return"B";if(score>=65)return"C";if(score>=50)return"D";return"F";}
function scoreStatus(score){if(score>=90)return"Excellent";if(score>=80)return"Very Good";if(score>=70)return"Good";if(score>=60)return"Needs Improvement";return"Needs Major Improvement";}
function scoreResult(score,max,feedback){return{score:scoreClamp(score,max),maxScore:max,feedback:[...new Set(feedback||[])]};}

function adaptiveSourceText(resume){
    const r=resume||{};
    return [r.name,r.summary,r.email,r.phone,r.linkedin,r.github,r.skills,r.education,r.experience,r.projects,r.certifications,r.languages,r.achievements,r.positions,r.interests].map(scoreJson).join(" ").toLowerCase();
}

function detectResumeProfile(resume){
    const text=adaptiveSourceText(resume);
    const groups={
        technology:["software","developer","engineering","programming","python","java","javascript","typescript","react","node.js","sql","machine learning","artificial intelligence","data science","algorithms","github","docker","kubernetes","api"],
        business:["management","business","research analyst","consulting","consultant","strategy","market research","stakeholder","bank","finance","financial","growth","product","marketing","sales","operations","business development","human resources","hr","economics"],
        culinary:["culinary","chef","cook","cooking","kitchen","restaurant","hospitality","baking","bakery","pastry","food","catering","hotel management","food production"],
        design:["designer","design","figma","user experience","ux","ui","wireframe","prototyping","typography","adobe","illustrator","photoshop","creative","visual design"],
        healthcare:["healthcare","clinical","patient","medical","medicine","nurse","nursing","doctor","pharmacy","pharmacist","physiotherapy","hospital","public health"]
    };
    const weights={technology:0,business:0,culinary:0,design:0,healthcare:0};
    Object.entries(groups).forEach(([group,terms])=>terms.forEach(term=>{if(text.includes(term))weights[group]+=term.includes(" ")?2:1;}));
    const ranked=Object.entries(weights).sort((a,b)=>b[1]-a[1]);
    const top=ranked[0];
    // Require a meaningful signal before assigning a specialist profile.
    const profile=top&&top[1]>=2?top[0]:"general";
    const policy=GO_RESUME_PROFILE_POLICIES[profile];
    return {type:profile, ...policy, scores:weights};
}

function scoreContact(resume,policy){
    let score=0;const feedback=[];
    if(scoreText(resume.name))score++;else feedback.push("Add your full name clearly at the top of the resume.");
    if(scoreText(resume.email).includes("@"))score++;else feedback.push("Add a professional email address.");
    if(scoreText(resume.phone))score++;else feedback.push("Add a reachable phone number.");
    // Social profiles are only part of the contact rubric when the detected
    // career profile can reasonably benefit from them.
    if(policy.linkedin){if(scoreUrl(resume.linkedin,"linkedin.com/"))score++;else feedback.push("Add a LinkedIn profile URL when it is relevant to your target career.");}
    if(policy.github){if(scoreUrl(resume.github,"github.com/"))score++;else feedback.push("Add a GitHub profile URL when it is relevant to your target career.");}
    return scoreResult(score,5,feedback);
}

function scoreStructure(resume,policy){
    const feedback=[];
    const core=[resume.summary,resume.education,resume.experience,resume.skills].filter(value=>Array.isArray(value)?value.length>0:scoreText(value)).length;
    let score=Math.min(6,core);
    if(core<3)feedback.push("Add the core resume sections relevant to your career: summary, skills, experience and education.");
    if(policy.projects){if(scoreItems(resume.projects).length)score++;else feedback.push("Add practical projects when they are relevant to your target career.");}
    if(scoreItems(resume.experience).length)score++;
    if(scoreItems(resume.skills).length)score++;
    if(scoreItems(resume.education).length)score++;
    return scoreResult(score,10,feedback);
}

function scoreSummary(resume){const summary=scoreText(resume.summary),feedback=[];if(!summary)return scoreResult(0,10,["Add a concise professional summary targeted to the role you want."]);let score=0;const words=scoreWords(summary);if(words>=35&&words<=100)score+=4;else if(words>=20)score+=2;else feedback.push("Expand the summary enough to communicate your role, strengths, and focus.");if(/\b(develop|engineer|build|design|analy[sz]|create|lead|speciali[sz]|experience|manage|research|cook|chef|serve)\w*/i.test(summary))score+=2;else feedback.push("Use a clear professional identity and action-oriented language in the summary.");if(/\b(python|java|javascript|react|sql|ai|ml|machine learning|data|cloud|software|backend|frontend|business|management|finance|marketing|culinary|hospitality|design|healthcare)\b/i.test(summary))score+=2;else feedback.push("Mention the professional area or role you are targeting.");if(scoreMetric(summary))score+=2;else feedback.push("Add one concrete scale or impact signal when appropriate.");return scoreResult(score,10,feedback);}

function scoreSkills(resume){const skills=scoreArray(resume.skills),feedback=[];if(!skills.length)return scoreResult(0,15,["Add relevant skills for your target career."]);let score=skills.length>=10?3:skills.length>=5?2:1;if(skills.length>50)feedback.push("Reduce keyword dumping and prioritize skills relevant to your target roles.");const evidenceText=`${scoreJson(resume.projects)} ${scoreJson(resume.experience)} ${scoreJson(resume.positions)} ${scoreJson(resume.achievements)}`;const evidenced=skills.filter(skill=>evidenceText.includes(skill.toLowerCase())).length;const ratio=evidenced/skills.length;if(ratio>=.60)score+=6;else if(ratio>=.40)score+=4;else if(ratio>=.20)score+=2;else feedback.push("Support more listed skills with evidence in experience, leadership, achievements or relevant work.");const skillText=skills.join(" ").toLowerCase();const categories=[/python|java|javascript|typescript|c\b|c\+\+|sql/,/react|node|fastapi|django|spring|express|angular|next/,/tensorflow|pytorch|llm|rag|nlp|machine learning|cnn|transformer/,/mongodb|postgresql|mysql|redis|firebase|database/,/docker|kubernetes|azure|aws|gcp|vercel|cloud/,/git|github|linux|ci\/cd|testing/,/excel|tableau|power bi|analytics|finance|marketing|sales|strategy|operations/,/figma|adobe|wireframe|typography|prototyping|visual/,/culinary|cooking|baking|pastry|food|kitchen|catering/,/clinical|patient|medical|healthcare|pharmacy/];const breadth=categories.filter(pattern=>pattern.test(skillText)).length;score+=breadth>=4?3:breadth>=2?2:1;return scoreResult(score,15,feedback);}

function scoreExperience(resume){const items=scoreItems(resume.experience),feedback=[];if(!items.length)return scoreResult(0,20,["Add internships, work experience, freelance work, volunteering, or other relevant practical experience."]);let score=Math.min(5,items.length*2);const descriptions=items.map(item=>scoreText(item&&item.description));const detailed=descriptions.filter(description=>scoreWords(description)>=25).length;if(detailed===items.length)score+=4;else if(detailed)score+=2;else feedback.push("Make experience descriptions detailed enough to show what you actually delivered.");const text=descriptions.join(" ");const actions=["built","developed","implemented","designed","engineered","deployed","automated","optimized","integrated","led","delivered","analyzed","created","managed","improved","researched","conducted","served","prepared","organized","coordinated"];const actionCount=actions.filter(action=>new RegExp(`\\b${action}\\w*\\b`,"i").test(text)).length;if(actionCount>=5)score+=4;else if(actionCount>=2)score+=2;else feedback.push("Start experience bullets with strong action verbs.");if(scoreMetric(text))score+=4;else feedback.push("Quantify experience with users, performance, scale, time saved, revenue, growth, or other measurable outcomes.");if(/\b(python|java|javascript|react|fastapi|sql|api|docker|aws|azure|ai|ml|database|backend|frontend|business|strategy|finance|research|marketing|operations|culinary|kitchen|hospitality|design|healthcare)\b/i.test(text))score+=3;else feedback.push("Mention the tools, methods, responsibilities or domain knowledge used in your experience.");return scoreResult(score,20,feedback);}

function projectInfo(project){return{title:scoreText(project&&(project.title||project.name)),description:scoreText(project&&project.description),technologies:scoreArray(project&&project.technologies),github:scoreText(project&&(project.github||project.githubUrl||project.repo||project.repository)),live:scoreText(project&&(project.live||project.liveDemo||project.demo||project.demoUrl))};}
function scoreProjects(resume,policy){if(!policy.projects)return scoreResult(0,0,[]);const projects=scoreItems(resume.projects),feedback=[];if(!projects.length)return scoreResult(0,20,["Add practical projects that demonstrate your skills when projects are relevant to your career."]);const data=projects.map(projectInfo);let score=Math.min(4,projects.length*2);const withTech=data.filter(project=>project.technologies.length).length;if(withTech===data.length)score+=4;else if(withTech)score+=2;else feedback.push("List the technologies, tools or methods used in every project.");const detailed=data.filter(project=>scoreWords(project.description)>=25).length;if(detailed===data.length)score+=4;else if(detailed)score+=2;else feedback.push("Explain the problem, solution, contribution and outcome in each project.");const linked=data.filter(project=>scoreUrl(project.github,"github.com/")).length;if(linked>=Math.min(3,data.length))score+=3;else if(linked)score++;else if(policy.github)feedback.push("Link important technical projects to their GitHub repositories.");if(data.some(project=>scoreUrl(project.live,"http")))score++;else feedback.push("Add live demos for deployable projects when possible.");const impact=data.filter(project=>scoreMetric(`${project.title} ${project.description}`)||/\b(improv|reduc|increas|optim|scal|automat|achiev|sav|boost|decreas)\w*/i.test(project.description)).length;if(impact===data.length)score+=4;else if(impact)score+=2;else feedback.push("Add measurable impact or outcomes to projects.");return scoreResult(score,20,feedback);}

function scoreAchievements(resume){const achievements=[...scoreItems(resume.achievements),...scoreItems(resume.positions)],feedback=[];if(!achievements.length)return scoreResult(0,10,["Add achievements, awards, leadership, competitions, recognition, or measurable accomplishments when available."]);let score=Math.min(4,achievements.length*2);const text=scoreJson(achievements);if(scoreMetric(text))score+=3;else feedback.push("Quantify your strongest achievements or leadership outcomes.");if(/\b(winner|rank|award|hackathon|finalist|top|lead|led|certified|selected|vice-president|president|co-founder|promotion|publication|impact)\b/i.test(text))score+=2;else feedback.push("Highlight recognition, leadership, promotion, publications, ranking, or competitive outcomes.");if(achievements.length>=3)score++;return scoreResult(score,10,feedback);}
function scoreEducation(resume){const items=scoreItems(resume.education);if(!items.length)return scoreResult(0,5,["Add your educational qualifications."]);const text=scoreJson(items);let score=3;if(/\b(university|college|institute)\b/i.test(text))score++;if(/\b(b\.?tech|b\.?e\.?|bachelor|master|m\.?tech|m\.?e\.?|degree|diploma)\b/i.test(text))score++;return scoreResult(score,5,[]);}
function scoreCertifications(resume){const items=scoreItems(resume.certifications);if(!items.length)return scoreResult(0,5,[]);let score=3;if(items.length>=2)score++;if(items.length>=3)score++;return scoreResult(score,5,[]);}

function calculateATSResumeScore(resume){const r=resume||{},policy=detectResumeProfile(r);const sections={contact:scoreContact(r,policy).score,structure:scoreStructure(r,policy).score,summary:scoreSummary(r).score,skills:scoreSkills(r).score,experience:scoreExperience(r).score,projects:policy.projects?scoreProjects(r,policy).score:0,achievements:scoreAchievements(r).score,education:scoreEducation(r).score,certifications:scoreCertifications(r).score};const feedback=[...scoreContact(r,policy).feedback,...scoreStructure(r,policy).feedback,...scoreSummary(r).feedback,...scoreSkills(r).feedback,...scoreExperience(r).feedback,...scoreProjects(r,policy).feedback,...scoreAchievements(r).feedback,...scoreEducation(r).feedback,...scoreCertifications(r).feedback];const sectionMax={...ATS_SCORING_V3.resume};if(!policy.projects)sectionMax.projects=0;const rawMax=Object.values(sectionMax).reduce((sum,value)=>sum+value,0);const rawTotal=Object.entries(sections).reduce((sum,[key,value])=>sum+(sectionMax[key]?value:0),0);const total=rawMax?Math.round(rawTotal/rawMax*100):0;return{total:scoreClamp(total,100),maxScore:100,percentage:scoreClamp(total,100),grade:scoreGrade(total),status:scoreStatus(total),sections,sectionMax,profile:policy};}

function calculateCareerProfileScore(resume,githubScore,linkedinEvidenceScore){const r=resume||{},policy=detectResumeProfile(r);const experience=scoreExperience(r).score;const projects=policy.projects?scoreProjects(r,policy).score:0;const skills=scoreSkills(r).score;const achievements=scoreAchievements(r).score;const education=scoreEducation(r).score;const certifications=scoreCertifications(r).score;const sections={experience:scoreClamp(experience*25/20,25),projects:policy.projectWeight?scoreClamp(projects*policy.projectWeight/20,policy.projectWeight):0,skills,github:policy.github?scoreClamp(githubScore==null?0:githubScore,policy.githubWeight):0,linkedin:policy.linkedin?scoreClamp(linkedinEvidenceScore==null?0:linkedinEvidenceScore,policy.linkedinWeight):0,achievements:scoreClamp(achievements*10/10,10),educationCertifications:scoreClamp((education+certifications)*10/10,10)};const sectionMax={experience:25,projects:policy.projectWeight,skills:15,github:policy.githubWeight,linkedin:policy.linkedinWeight,achievements:10,educationCertifications:10};const rawMax=Object.values(sectionMax).reduce((sum,value)=>sum+value,0);const rawTotal=Object.entries(sections).reduce((sum,[key,value])=>sum+(sectionMax[key]?value:0),0);const total=rawMax?Math.round(rawTotal/rawMax*100):0;return{total:scoreClamp(total,100),maxScore:100,percentage:scoreClamp(total,100),grade:scoreGrade(total),status:scoreStatus(total),sections,sectionMax,profile:policy};}

function calculateFullATSScore(resume){const ats=calculateATSResumeScore(resume);const career=calculateCareerProfileScore(resume);return{...ats,resumeScore:ats.total,atsResumeScore:ats.total,careerProfileScore:career.total,careerScore:career.total,careerSections:career.sections,careerSectionMax:career.sectionMax,careerProfileResult:career,profile:ats.profile};}

window.GO_RESUME_PROFILE_POLICIES=GO_RESUME_PROFILE_POLICIES;
window.detectResumeProfile=detectResumeProfile;
window.ATS_SCORING_V3=ATS_SCORING_V3;
window.calculateATSResumeScore=calculateATSResumeScore;
window.calculateCareerProfileScore=calculateCareerProfileScore;
window.calculateFullATSScore=calculateFullATSScore;
console.log("GO RESUME Adaptive Scoring Engine V5 loaded successfully.");
