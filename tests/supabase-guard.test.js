// The manual Supabase integration runner must refuse to run without a
// dedicated disposable project and explicit operator confirmation.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const env = { ...process.env };
for (const key of [
  "GO_RESUME_TEST_SUPABASE_URL",
  "GO_RESUME_TEST_SUPABASE_SECRET_KEY",
  "GO_RESUME_TEST_SUPABASE_PROJECT_REF",
  "GO_RESUME_TEST_ISOLATED",
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY"
]) delete env[key];

let result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "no-config runner must fail closed");
assert.match(result.stderr, /Dedicated test Supabase credentials/);

env.GO_RESUME_TEST_SUPABASE_URL = "https://production.example.invalid";
env.GO_RESUME_TEST_SUPABASE_SECRET_KEY = "fake-secret";
env.GO_RESUME_TEST_SUPABASE_PROJECT_REF = "testreference123456";
env.GO_RESUME_TEST_ISOLATED = "I_CONFIRM_THIS_SUPABASE_PROJECT_IS_DISPOSABLE";
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "invalid Supabase origin must fail closed");
assert.match(result.stderr, /Test URL must match/);

env.GO_RESUME_TEST_SUPABASE_URL = "https://testreference123456.supabase.co";
env.SUPABASE_URL = env.GO_RESUME_TEST_SUPABASE_URL;
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "same-as-application database must be rejected");
assert.match(result.stderr, /matches the regular application Supabase URL/);

console.log("GO RESUME isolated Supabase runner safety guards: PASS");
