import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { authEnvironment, authCallbackOrigin } from "../lib/auth-environment.ts";

const initial = { ...process.env };
afterEach(() => { process.env = { ...initial }; });
function configure(ref) {
  process.env.NEXT_PUBLIC_SUPABASE_URL = `https://${ref}.supabase.co`;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "public-test-key";
}
test("local usa exclusivamente el proyecto de desarrollo configurado", () => {
  delete process.env.VERCEL_ENV;
  process.env.SUPABASE_DEV_PROJECT_REF = "devtest"; configure("devtest");
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3210";
  assert.equal(authCallbackOrigin(), "http://localhost:3210");
  configure("other"); assert.throws(authEnvironment);
});
test("producción exige activación, proyecto separado y origen exacto", () => {
  process.env.VERCEL_ENV = "production";
  process.env.SUPABASE_DEV_PROJECT_REF = "nrxzcgdmvyrzhijcygdk";
  process.env.SUPABASE_PROD_PROJECT_REF = "tuyaiymnhzmylanbkaqq";
  configure("tuyaiymnhzmylanbkaqq");
  delete process.env.FINANZA_PRODUCTION_READY;
  assert.throws(authEnvironment);
  process.env.FINANZA_PRODUCTION_READY = "true";
  process.env.NEXT_PUBLIC_APP_URL = "https://finanzas-app-olive-six.vercel.app";
  assert.equal(authCallbackOrigin(), process.env.NEXT_PUBLIC_APP_URL);
  process.env.NEXT_PUBLIC_APP_URL = "https://other.example"; assert.throws(authCallbackOrigin);
  configure("nrxzcgdmvyrzhijcygdk"); assert.throws(authEnvironment);
});
