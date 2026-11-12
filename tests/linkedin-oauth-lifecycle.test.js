// All identity, OAuth, provider and database data here are fictional.
// This tests the actual LinkedIn handlers without live credentials or requests.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");

const secret = "synthetic-test-state-key";
const database = new Map();
const calls = [];
const logs = [];
const SENSITIVE = "SENSITIVE_PRIVATE_PROVIDER_DETAIL";
let failDatabase = false;
let providerCalls = 0;
const auth = {
  async getCurrentUser(req) { return req.user ? {id:req.user} : null; },
  isSameOriginRequest(req) { return !req.crossOrigin; },
  async supabase(route, options = {}) {
    calls.push({route, method:options.method || "GET"});
    if (failDatabase) throw new Error(SENSITIVE);
    const [table, rawQuery] = route.split("?");
    assert.equal(table, "linkedin_connections");
    const params = new URLSearchParams(rawQuery || "");
    const subject = (params.get("linkedin_sub") || "").replace(/^eq\./, "");
    const owner = (params.get("user_id") || "").replace(/^eq\./, "");
    if (options.method === "DELETE") {
      database.delete(owner);
      return null;
    }
    if (options.method === "POST") {
      const record = JSON.parse(options.body);
      for (const existing of database.values()) {
        if (existing.linkedin_sub === record.linkedin_sub &&
            existing.user_id !== record.user_id) {
          const error = new Error("duplicate");
          error.status = 409;
          throw error;
        }
      }
      database.set(record.user_id, record);
      return null;
    }
    if (subject) {
      const match = [...database.values()].find(record => record.linkedin_sub === subject);
      return match ? [{user_id:match.user_id}] : [];
    }
    if (owner) {
      const record = database.get(owner);
      return record ? [record] : [];
    }
    throw new Error("Unexpected query");
  }
};
const ctx = vm.createContext({
  auth, crypto, Buffer, URL, URLSearchParams, Date, AbortController, setTimeout, clearTimeout,
  process:{env:{
    LINKEDIN_CLIENT_ID:"fictional-app",
    LINKEDIN_CLIENT_SECRET:"fictional-client-key",
    LINKEDIN_REDIRECT_URI:"https://example.invalid/api/linkedin/callback",
    GO_RESUME_SESSION_SECRET:secret
  }},
  console:{error(...args){ logs.push(JSON.stringify(args)); }},
  fetch:async url => {
    providerCalls++;
    if (url.includes("/oauth/v2/accessToken")) {
      return {ok:true,status:200,async json(){return {access_token:"fictional-access-token"};}};
    }
    if (url.includes("/v2/userinfo")) {
      return {ok:true,status:200,async json(){return {
        sub:"synthetic-member-1",name:"Example Tester",
        given_name:"Example",family_name:"Tester",email:"tester@example.invalid"
      };}};
    }
    throw new Error("Unexpected provider URL");
  }
});
function load(path) {
  const source = fs.readFileSync(path,"utf8")
    .replace(/^import crypto from "node:crypto";\s*$/m,"")
    .replace(/^import auth from "..\/_auth.js";\s*$/m,"")
    .replace("export default async function handler", "async function handler");
  return vm.runInContext("(function(){" + source + ";return handler;})()",ctx,{filename:path});
}
const callback = load("api/linkedin/callback.js");
const status = load("api/linkedin/me.js");
const disconnect = load("api/linkedin/logout.js");

function res() {
  return {
    statusCode:0, headers:{}, body:null, location:null,
    setHeader(k,v){this.headers[k]=v;},
    status(n){this.statusCode=n; return this;},
    json(value){this.body=JSON.parse(JSON.stringify(value)); return this;},
    redirect(n,value){this.statusCode=n;this.location=value;return this;}
  };
}
function state(owner) {
  const encoded=Buffer.from(JSON.stringify({
    userId:owner,origin:"https://example.invalid",exp:Date.now()+120000
  })).toString("base64url");
  return encoded + "." + crypto.createHmac("sha256",secret).update(encoded).digest("base64url");
}
async function main() {
  const connect = res();
  await callback({query:{code:"fictional-authorization",state:state("user-one")},
    user:"user-one",headers:{host:"example.invalid"}},connect);
  assert.equal(connect.statusCode,302);
  assert.match(connect.location,/linkedin=connected/);
  assert.equal(database.size,1);
  assert.equal(database.get("user-one").linkedin_sub,"synthetic-member-1");
  assert.equal(database.get("user-one").linkedin_email,"tester@example.invalid");

  const me = res();
  await status({user:"user-one"},me);
  assert.equal(me.statusCode,200);
  assert.equal(me.body.connected,true);
  assert.equal(me.body.profile.name,"Example Tester");
  assert.equal(me.headers["Cache-Control"],"no-store");
  const anon=res();
  await status({},anon);
  assert.equal(anon.body.connected,false);

  const before=providerCalls;
  const switched=res();
  await callback({query:{code:"not-used",state:state("user-one")},
    user:"user-two",headers:{host:"example.invalid"}},switched);
  assert.match(switched.location,/linkedin=error/);
  assert.equal(providerCalls,before,"changed session cannot fetch LinkedIn token");

  const duplicate=res();
  await callback({query:{code:"fictional-authorization",state:state("user-two")},
    user:"user-two",headers:{host:"example.invalid"}},duplicate);
  assert.match(decodeURIComponent(duplicate.location),/already connected to another/i);
  assert.equal(database.size,1,"existing identity must not be transferred");

  const cross=res();
  await disconnect({user:"user-one",method:"POST",crossOrigin:true},cross);
  assert.equal(cross.statusCode,403);
  assert.equal(database.size,1);
  const wrongMethod=res();
  await disconnect({user:"user-one",method:"GET"},wrongMethod);
  assert.equal(wrongMethod.statusCode,405);

  const dropped=res();
  await disconnect({user:"user-one",method:"POST"},dropped);
  assert.equal(dropped.statusCode,200);
  assert.equal(dropped.body.connected,false);
  assert.equal(database.size,0);
  const after=res();
  await status({user:"user-one"},after);
  assert.equal(after.body.connected,false);

  failDatabase=true;
  const brokenStatus=res();
  await status({user:"user-one"},brokenStatus);
  assert.equal(brokenStatus.statusCode,500);
  const brokenDisconnect=res();
  await disconnect({user:"user-one",method:"POST"},brokenDisconnect);
  assert.equal(brokenDisconnect.statusCode,500);
  assert.equal(brokenDisconnect.body.connected,true);
  assert.ok(!logs.join(" ").includes(SENSITIVE),"provider/database secrets cannot reach logs");
  assert.ok(!JSON.stringify(brokenStatus.body).includes(SENSITIVE));
  assert.ok(!JSON.stringify(brokenDisconnect.body).includes(SENSITIVE));
  console.log("GO RESUME LinkedIn synthetic connect/status/duplicate/disconnect: PASS");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
