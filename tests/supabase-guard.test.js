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
  "GO_RESUME_TEST_LOCAL",
  "GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF",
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
env.GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF = "productionref123";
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

env.GO_RESUME_TEST_SUPABASE_URL = "https://testreference123456.supabase.co";
delete env.SUPABASE_URL;
delete env.GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF;
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "production-ref omission must fail closed");
assert.match(result.stderr, /valid production Supabase project ref/);

env.GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF = "testreference123456";
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "production and test refs must differ");
assert.match(result.stderr, /matches a production Supabase project/);

env.GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF = "productionref123";
env.GO_RESUME_TEST_SUPABASE_PROJECT_REF = "htavdqeldtcepumdxetf";
env.GO_RESUME_TEST_SUPABASE_URL = "https://htavdqeldtcepumdxetf.supabase.co";
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "the known production ref must always be blocked");
assert.match(result.stderr, /matches a production Supabase project/);

env.GO_RESUME_TEST_SUPABASE_PROJECT_REF = "testreference123456";
env.GO_RESUME_TEST_SUPABASE_URL = "https://testreference123456.supabase.co/rest/v1";
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "path-bearing test Supabase URL must be rejected");
assert.match(result.stderr, /must be an HTTPS project origin/);

// An explicit local mode must accept only the precise loopback Supabase API.
// No test may connect to a remote host or inherited production credentials.
env.GO_RESUME_TEST_LOCAL = "I_CONFIRM_THIS_IS_A_LOCAL_SUPABASE_STACK";
env.GO_RESUME_TEST_SUPABASE_URL = "https://testreference123456.supabase.co";
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "local mode must reject hosted URLs");
assert.match(result.stderr, /Local integration requires/);

env.GO_RESUME_TEST_SUPABASE_URL = "http://localhost:54321";
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "local mode requires exact IPv4 loopback URL");
assert.match(result.stderr, /Local integration requires/);

env.GO_RESUME_TEST_SUPABASE_URL = "http://127.0.0.1:54321";
env.SUPABASE_URL = "https://htavdqeldtcepumdxetf.supabase.co";
result = spawnSync(process.execPath, ["tests/supabase-integration.test.js"], {
  env, encoding: "utf8", timeout: 5000
});
assert.notEqual(result.status, 0, "local mode must not override inherited production URL");
assert.match(result.stderr, /refuses inherited application database credentials/);
