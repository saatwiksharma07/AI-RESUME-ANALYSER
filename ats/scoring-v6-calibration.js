// GO RESUME — V6 scoring calibration
// Optional evidence is removed from the denominator when absent. Required
// career evidence remains scored normally.
(function(){
 const original=window.calculateFullATSScore;
 if(typeof original!=="function")return;
 function recalc(result,sections,max){let total=0,den=0;Object.entries(max||{}).forEach(([k,w])=>{const n=Number(w)||0;if(n>0){den+=n;total+=Math.max(0,Math.min(n,Number(sections?.[k])||0))}});return den?Math.round(total/den*100):0}
 function grade(s){return s>=90?"A+":s>=85?"A":s>=75?"B":s>=65?"C":s>=50?"D":"F"}
 function status(s){return s>=90?"Excellent":s>=80?"Very Good":s>=70?"Good":s>=60?"Needs Improvement":"Needs Major Improvement"}
 window.calculateFullATSScore=function(resume){
   const r=original(resume||{}),p=r.profile||{};
   const rm=r.resumeScoreResult||{}, cm=r.careerProfileResult||{};
   const resumeMax={...(rm.sectionMax||r.sectionMax||{})};
   const resumeSections={...(rm.sections||{})};
   const careerMax={...(cm.sectionMax||r.careerSectionMax||{})};
   const careerSections={...(cm.sections||r.careerSections||{})};
   const optionalResume={business:["summary"],general:["summary"],culinary:["summary"],healthcare:["summary"]};
   (optionalResume[p.type]||[]).forEach(k=>{if(!resumeSections[k])resumeMax[k]=0});
   if(p.type!=="technology"&&p.type!=="design"&&!resumeSections.projects)resumeMax.projects=0;
   // LinkedIn is an enhancement for business/general/design, not a penalty.
   if(p.applicability?.linkedin==="optional"&&!resume.linkedin)delete careerMax.linkedin;
   if(p.applicability?.linkedin==="medium"&&!resume.linkedin)delete careerMax.linkedin;
   // Certifications are only denominator-relevant where the profile marks them high.
   if(!resume.certifications?.length&&p.applicability?.certifications!=="high")resumeMax.certifications=0;
   const newResume=recalc(r,resumeSections,resumeMax);
   const newCareer=recalc(r,careerSections,careerMax);
   rm.total=newResume;rm.percentage=newResume;rm.grade=grade(newResume);rm.status=status(newResume);rm.sectionMax=resumeMax;r.resumeScoreResult=rm;r.resumeScore=newResume;r.sectionMax=resumeMax;
   cm.total=newCareer;cm.percentage=newCareer;cm.grade=grade(newCareer);cm.status=status(newCareer);cm.sectionMax=careerMax;r.careerProfileResult=cm;r.careerProfileScore=newCareer;r.careerScore=newCareer;r.careerGrade=grade(newCareer);r.careerStatus=status(newCareer);r.careerSections=careerSections;r.careerSectionMax=careerMax;
   const notes=[];
   if(!resume.summary&&optionalResume[p.type]?.includes("summary"))notes.push("Summary is optional for this career profile when the experience section already communicates the candidate's value.");
   if(p.applicability?.linkedin==="optional"&&!resume.linkedin)notes.push("LinkedIn is optional for this profile and is not reducing the score.");
   if(p.sections?.projects===0)notes.push("Projects are not applicable to the detected career profile and are excluded from the score.");
   r.feedback=[...new Set([...(r.feedback||[]),...notes])];
   return r;
 };
 window.GO_RESUME_SCORING_VERSION="6.1.0";
 console.log("GO RESUME scoring calibration V6.1 loaded.");
})();
