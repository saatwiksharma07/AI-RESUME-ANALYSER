"""GO RESUME Career Intelligence V2.1.
Transparent ML + evidence matching. Outputs are comparative resume-fit estimates,
not probabilities of getting hired.
"""
from __future__ import annotations
import hashlib,json,math,os,re,traceback,urllib.parse,urllib.request
from datetime import datetime,timezone
from http.server import BaseHTTPRequestHandler
from pathlib import Path
BASE=Path(__file__).resolve().parents[2]

def load_json(path, fallback):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        print(f"Career Intelligence asset load failed: {path}: {exc!r}")
        return fallback

MODEL=load_json(BASE/"ml"/"career_intelligence"/"model.json", {})
ROLE_DATA=load_json(BASE/"ml"/"career_intelligence"/"role_profiles.json", {"version":"0","roles":{}})
ROLE_PROFILES=ROLE_DATA.get("roles",{}) if isinstance(ROLE_DATA,dict) else {}
SESSION_COOKIE="go_resume_session"
TEMPERATURE=10.0
ALIASES={
 "business analysis":["business analysis","business analyst","business case","case study"],"requirements":["requirements","requirement gathering","requirements gathering","client requirements"],"process improvement":["process improvement","streamlined","streamlined process","automated the process","operating procedures"],"data analysis":["data analysis","data analytics","analyzed","analysis","analyst"],"financial analysis":["financial analysis","financial","finance","cashflow","cash flow","balance sheet","profitability","revenue"],"strategy":["strategy","strategized","strategic","go-to-market","go to market","growth strategy"],"market research":["market research","market potential","primary and secondary research","secondary research"],"problem solving":["problem solving","problem-solving","case","restructured","solving"],"communication":["communication","client facing","client-facing","public relations","publications","presentation","presentations"],"stakeholder management":["stakeholder","stakeholders","client","vendors","top management"],"excel":["excel","ms office","microsoft excel"],"power bi":["power bi","powerbi"],"business intelligence":["business intelligence","power bi","business insights"],"analytics":["analytics","analysis","analyzed","forecasted","forecasting"],"product requirements":["product requirements","product features","product development"],"product strategy":["product strategy","go-to-market","go to market","product development"],"customer discovery":["customer sentiments","customer research","customer discovery"],"kpi":["kpi","performance","growth","output"],"consulting":["consulting","consultant","live case","case for","client-facing"],"benchmarking":["benchmark","benchmarks","benchmarking"],"growth strategy":["growth","growth potential","growth strategy"],"due diligence":["due diligence","research","analysis"],"project management":["project management","projects","team administration","managed","coordinated"],"leadership":["led a team","vice-president","vice president","president","headed","co-founder","co founded"],"business development":["business development","entrepreneurial opportunities","partnerships","fundraising"],"operations":["operations","operating procedures","team administration"],"marketing":["marketing","marketing campaigns","campaigns"],"campaigns":["campaign","campaigns"],"human resources":["human resources","human resource","hr"],"recruitment":["recruitment","hiring","talent acquisition"],"python":["python"],"java":["java"],"javascript":["javascript"],"typescript":["typescript"],"sql":["sql"],"react":["react"],"node.js":["node.js","nodejs"],"fastapi":["fastapi"],"machine learning":["machine learning","ml"],"pytorch":["pytorch"],"tensorflow":["tensorflow"],"llm":["llm","llms","large language model"],"rag":["rag","retrieval augmented generation","retrieval-augmented generation"],"docker":["docker"],"git":["git","github"],"aws":["aws"],"azure":["azure"],"figma":["figma"],"user research":["user research"],"prototyping":["prototyping","prototype"],"adobe":["adobe","photoshop","illustrator"],"culinary":["culinary","cooking","cook","chef"],"food safety":["food safety","sanitation","haccp"],"kitchen operations":["kitchen operations","kitchen","restaurant operations"],"food preparation":["food preparation"],"hospitality":["hospitality","hotel","guest service","restaurant"],"customer service":["customer service","guest service"]}
def tokenize(text):return re.findall(r"[a-z][a-z0-9+#.-]*",str(text).lower())
def normalize(text):
 v=str(text or "").lower().replace("nodejs","node.js").replace("nextjs","next.js").replace("scikit learn","scikit-learn")
 return re.sub(r"\s+"," ",re.sub(r"[^a-z0-9+#./%\-]+"," ",v)).strip()
def flatten(value,depth=0):
 if value is None or depth>6:return ""
 if isinstance(value,(str,int,float,bool)):return str(value)
 if isinstance(value,list):return " ".join(flatten(x,depth+1) for x in value)
 if isinstance(value,dict):return " ".join(f"{k} {flatten(v,depth+1)}" for k,v in value.items())
 return ""
def skill_present(skill,text,tokens):
 target=normalize(skill)
 if not target:return False
 if target in text:return True
 aliases=ALIASES.get(str(skill).lower(),[])
 if any(normalize(a) in text for a in aliases):return True
 return len(target.split())==1 and target in tokens
def cookie_value(header,name):
 for part in str(header or "").split(";"):
  key,sep,value=part.strip().partition("=")
  if sep and key==name:return urllib.parse.unquote(value)
 return ""
def supabase_url():return re.sub(r"/rest/v1/?$","",str(os.environ.get("SUPABASE_URL","")).strip().rstrip("/"))
def supabase_key():return (os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
def authenticated(request):
 token=cookie_value(request.headers.get("Cookie",""),SESSION_COOKIE);key=supabase_key();base=supabase_url()
 if not token or not key or not base:return False
 token_hash=hashlib.sha256(token.encode()).hexdigest();now=datetime.now(timezone.utc).isoformat()
 query=urllib.parse.urlencode({"select":"user_id","token_hash":f"eq.{token_hash}","expires_at":f"gt.{now}","limit":"1"})
 req=urllib.request.Request(f"{base}/rest/v1/auth_sessions?{query}",headers={"apikey":key,"Accept":"application/json"})
 if not key.startswith("sb_secret_"):req.add_header("Authorization",f"Bearer {key}")
 try:
  with urllib.request.urlopen(req,timeout=5) as response:
   rows=json.loads(response.read().decode());return bool(rows and rows[0].get("user_id"))
 except Exception as exc:
  print("Career Intelligence auth lookup failed:",repr(exc));return False

def evidence_coverage(role,text):
 p=ROLE_PROFILES.get(role,{}) if isinstance(ROLE_PROFILES,dict) else {}
 if not isinstance(p,dict):p={}
 tokens=set(tokenize(text));norm=normalize(text);req=p.get("required",[]) or [];pref=p.get("preferred",[]) or []
 req=[str(s) for s in req if s];pref=[str(s) for s in pref if s]
 mr=[s for s in req if skill_present(s,norm,tokens)];mp=[s for s in pref if skill_present(s,norm,tokens)]
 return {"matchedRequired":mr,"missingRequired":[s for s in req if s not in mr],"matchedPreferred":mp,"missingPreferred":[s for s in pref if s not in mp],"requiredCoverage":round(len(mr)/len(req)*100,1) if req else 100,"preferredCoverage":round(len(mp)/len(pref)*100,1) if pref else 100}
def predict_roles(text,top_k=3):
 classes=MODEL.get("classes",[]) or [];priors=MODEL.get("class_priors",{}) or {};weights=MODEL.get("weights",{}) or {}
 if not classes or not weights:raise RuntimeError("Career model is missing classes or weights.")
 tokens=set(tokenize(text));norm=normalize(text);scores={}
 for role in classes:
  role_weights=weights.get(role,{}) or {}
  s=math.log(max(float(priors.get(role,.0001)),1e-12));s+=sum(float(role_weights.get(t,0)) for t in tokens);scores[role]=s
 mx=max(scores.values());raw={r:math.exp((s-mx)/TEMPERATURE) for r,s in scores.items()};total=sum(raw) or 1;ml={r:raw[r]/total for r in scores};evidence={r:evidence_coverage(r,norm) for r in scores}
 blended={r:ml[r]*.65+(evidence[r]["requiredCoverage"]/100)*.25+(evidence[r]["preferredCoverage"]/100)*.10 for r in scores};bt=sum(blended) or 1
 return sorted(({"role":r,"confidence":round(blended[r]/bt*100,2)} for r in scores),key=lambda x:x["confidence"],reverse=True)[:top_k]
def role_fit(role,text):
 c=evidence_coverage(role,text);p=ROLE_PROFILES.get(role,{}) if isinstance(ROLE_PROFILES,dict) else {}
 fit=round(c["requiredCoverage"]*.75+c["preferredCoverage"]*.25,1)
 return {"careerFit":fit,"matchedSkills":c["matchedRequired"]+c["matchedPreferred"],"missingSkills":c["missingRequired"],"recommendedSkills":c["missingRequired"][:4]+c["missingPreferred"][:2],"requiredCoverage":c["requiredCoverage"],"preferredCoverage":c["preferredCoverage"],"fitBreakdown":{"requiredWeight":75,"preferredWeight":25,"requiredCount":len(p.get("required",[]) or []) if isinstance(p,dict) else 0,"preferredCount":len(p.get("preferred",[]) or []) if isinstance(p,dict) else 0}}
def build_predictions(text):
 predictions=predict_roles(text)
 for item in predictions:item.update(role_fit(item["role"],text));item["evidenceStrength"]=item["careerFit"]
 return predictions
def response(handler,status,body):
 payload=json.dumps(body,ensure_ascii=False).encode();handler.send_response(status);handler.send_header("Content-Type","application/json; charset=utf-8");handler.send_header("Cache-Control","no-store");handler.end_headers();handler.wfile.write(payload)
class handler(BaseHTTPRequestHandler):
 def do_POST(self):
  if not authenticated(self):response(self,401,{"error":"You must be signed in."});return
  try:
   length=int(self.headers.get("Content-Length","0"))
   if length<=0 or length>150000:response(self,400,{"error":"Invalid request body."});return
   body=json.loads(self.rfile.read(length).decode());resume=body.get("resume") or {};text=flatten(resume)
   if len(text.strip())<20:response(self,400,{"error":"Not enough resume information to predict a career role."});return
   predictions=build_predictions(text);top=predictions[0]
   response(self,200,{"model":MODEL.get("algorithm","multinomial_naive_bayes"),"modelVersion":MODEL.get("version","unknown"),"trainingDocuments":MODEL.get("training_documents",0),"predictions":predictions,"topRole":top["role"],"careerFit":top["careerFit"],"skillGaps":top["missingSkills"],"method":"65% ML language match + 25% required-skill evidence + 10% preferred-skill evidence"})
  except json.JSONDecodeError:response(self,400,{"error":"Request body must be valid JSON."})
  except Exception as exc:
   print("Career Intelligence error:",repr(exc));print(traceback.format_exc())
   response(self,500,{"error":"Career Intelligence prediction failed."})
 def do_GET(self):response(self,200,{"service":"GO RESUME Career Intelligence","model":MODEL.get("algorithm","multinomial_naive_bayes"),"modelVersion":MODEL.get("version","unknown"),"trainingDocuments":MODEL.get("training_documents",0),"roles":MODEL.get("classes",[]),"roleProfileVersion":ROLE_DATA.get("version","unknown") if isinstance(ROLE_DATA,dict) else "unknown"})
