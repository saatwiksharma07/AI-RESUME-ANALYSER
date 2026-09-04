// GO RESUME — V6.3 scoring calibration + legacy-result safety
(function(){
 const original=window.calculateFullATSScore;
 if(typeof original!=="function")return;
 function recalc(sections,max){let total=0,den=0;Object.entries(max||{}).forEach(([k,w])=>{const n=Number(w)||0;if(n>0){den+=n;total+=Math.max(0,Math.min(n,Number(sections?.[k])||0))}});return den?Math.round(total/den*100):0}
 function grade(s){return s>=90?"A+":s>=85?"A":s>=75?"B":s>=65?"C":s>=50?"D":"F"}
 function status(s){return s>=90?"Excellent":s>=80?"Very Good":s>=70?"Good":s>=60?"Needs Improvement":"Needs Major Improvement"}
 function removeWarnings(list,p){return [...new Set((list||[]).filter(msg=>{const x=String(msg).toLowerCase();if(["business","general","culinary","healthcare"].includes(p.type)&&x.includes("add a concise professional summary"))return false;if(!p.sections?.github&&x.includes("github"))return false;if(!p.sections?.linkedin&&x.includes("linkedin"))return false;if(p.sections?.projects===0&&x.includes("practical projects"))return false;return true}))]}
 window.calculateFullATSScore=function(resume){
   const r=original(resume||{}),p=r.profile||{},rm=r.resumeScoreResult||{},cm=r.careerProfileResult||{};
   // V6 normally stores ATS data inside resumeScoreResult. The fallbacks below
   // keep the report safe if a stale/cached legacy scoring file is encountered.
   const resumeMax={...(rm.sectionMax||r.sectionMax||{})};
   const resumeSections={...(rm.sections||r.sections||{})};
   const careerMax={...(cm.sectionMax||r.careerSectionMax||{})};
   const careerSections={...(cm.sections||r.careerSections||{})};
   const optionalSummary=["business","general","culinary","healthcare"];
   if(optionalSummary.includes(p.type)&&!resume.summary)resumeMax.summary=0;
   if(["business","general","culinary","healthcare"].includes(p.type)&&resumeMax.contact>3){resumeMax.contact=3;resumeSections.contact=Math.min(3,Number(resumeSections.contact)||0)}
   if(p.type!=="technology"&&p.type!=="design"&&!resumeSections.projects)resumeMax.projects=0;
   if((p.applicability?.linkedin==="optional"||p.applicability?.linkedin==="medium")&&!resume.linkedin)delete careerMax.linkedin;
   if(!resume.certifications?.length&&p.applicability?.certifications!=="high")resumeMax.certifications=0;
   const newResume=recalc(resumeSections,resumeMax),newCareer=recalc(careerSections,careerMax);
   rm.total=newResume;rm.percentage=newResume;rm.grade=grade(newResume);rm.status=status(newResume);rm.sectionMax=resumeMax;rm.sections=resumeSections;rm.feedback=removeWarnings(rm.feedback||r.feedback,p);r.resumeScoreResult=rm;r.resumeScore=newResume;r.atsResumeScore=newResume;r.sectionMax=resumeMax;r.sections=resumeSections;
   cm.total=newCareer;cm.percentage=newCareer;cm.grade=grade(newCareer);cm.status=status(newCareer);cm.sectionMax=careerMax;cm.sections=careerSections;cm.feedback=removeWarnings(cm.feedback,p);r.careerProfileResult=cm;r.careerProfileScore=newCareer;r.careerScore=newCareer;r.careerGrade=grade(newCareer);r.careerStatus=status(newCareer);r.careerSections=careerSections;r.careerSectionMax=careerMax;
   const notes=[];if(!resume.summary&&optionalSummary.includes(p.type))notes.push("Summary is optional for this career profile and is not reducing the score.");if(!resume.linkedin&&(p.applicability?.linkedin==="optional"||p.applicability?.linkedin==="medium"))notes.push("LinkedIn is optional for this profile and is not reducing the score.");if(p.sections?.projects===0)notes.push("Projects are not applicable to the detected career profile and are excluded from the score.");
   r.feedback=removeWarnings(r.feedback,p);r.feedback=[...new Set([...(r.feedback||[]),...notes])];return r;
 };
 window.GO_RESUME_SCORING_VERSION="6.3.0";
 console.log("GO RESUME scoring calibration V6.3 loaded.");
})();
