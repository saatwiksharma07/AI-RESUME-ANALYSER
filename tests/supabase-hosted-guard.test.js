// Confirm hosted-rate integration preflight fails closed without staging-only
// credentials or when the expected project IDs / URL are substituted.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");

const env = { ...process.env };
for (const k of [
  "GO_RESUME_TEST_ISOLATED", "GO_RESUME_TEST_LOCAL",
  "GO_RESUME_TEST_SUPABASE_URL", "GO_RESUME_TEST_SUPABASE_SECRET_KEY",
  "GO_RESUME_TEST_SUPABASE_PROJECT_REF", "GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF",
  "SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"
]) delete env[k];
const script = ["tests/supabase-hosted-rate-limit.test.js"];
function refused(message) {
  const result = spawnSync(process.execPath, script, {
    env, encoding: "utf8", timeout: 5000
  });
  assert.notEqual(result.status, 0, message);
  assert.match(result.stderr, /Refusing hosted rate-limit test/);
}
refused("no credentials must fail closed");
env.GO_RESUME_TEST_ISOLATED = "I_CONFIRM_THIS_SUPABASE_PROJECT_IS_DISPOSABLE";
env.GO_RESUME_TEST_SUPABASE_SECRET_KEY = "fake-staging-key";
env.GO_RESUME_TEST_SUPABASE_PROJECT_REF = "ylltkxofujzhlnksiodv";
env.GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF = "htavdqeldtcepumdxetf";
env.GO_RESUME_TEST_SUPABASE_URL = "https://htavdqeldtcepumdxetf.supabase.co";
refused("production URL must be rejected");
env.GO_RESUME_TEST_SUPABASE_URL = "https://ylltkxofujzhlnksiodv.supabase.co";
env.GO_RESUME_TEST_SUPABASE_PROJECT_REF = "htavdqeldtcepumdxetf";
refused("production ref must be rejected");
env.GO_RESUME_TEST_SUPABASE_PROJECT_REF = "ylltkxofujzhlnksiodv";
env.SUPABASE_URL = "https://htavdqeldtcepumdxetf.supabase.co";
refused("inherited production URL must be rejected");
env.SUPABASE_URL = "";
env.GO_RESUME_TEST_LOCAL = "I_CONFIRM_THIS_IS_A_LOCAL_SUPABASE_STACK";
refused("local mode must not bypass staging-only preflight");
console.log("GO RESUME hosted staging test preflight safety guards: PASS");
