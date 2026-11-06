const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const env = { ...process.env };
for (const name of [
  "GO_RESUME_TEST_LOCAL", "GO_RESUME_TEST_ISOLATED",
  "GO_RESUME_TEST_SUPABASE_URL", "GO_RESUME_TEST_SUPABASE_SECRET_KEY",
  "SUPABASE_URL", "SUPABASE_SECRET_KEY"
]) delete env[name];

let result = spawnSync(process.execPath, ["tests/email-otp-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0);
assert.match(result.stderr, /Refusing email OTP tests/);

env.GO_RESUME_TEST_LOCAL = "I_CONFIRM_THIS_IS_A_LOCAL_SUPABASE_STACK";
env.GO_RESUME_TEST_ISOLATED = "I_CONFIRM_THIS_SUPABASE_PROJECT_IS_DISPOSABLE";
env.GO_RESUME_TEST_SUPABASE_URL = "https://htavdqeldtcepumdxetf.supabase.co";
env.GO_RESUME_TEST_SUPABASE_SECRET_KEY = "test";
result = spawnSync(process.execPath, ["tests/email-otp-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0);
assert.match(result.stderr, /Refusing email OTP tests/);

env.GO_RESUME_TEST_SUPABASE_URL = "http://127.0.0.1:54321";
env.SUPABASE_URL = "https://htavdqeldtcepumdxetf.supabase.co";
result = spawnSync(process.execPath, ["tests/email-otp-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0);
assert.match(result.stderr, /Refusing email OTP tests/);
console.log("GO RESUME opt-in email OTP runner isolation guards: PASS");
