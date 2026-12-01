import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { authEnvironment, authCallbackOrigin, googleAuthEnabled } from "../lib/auth-environment.ts";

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
test("Google requiere habilitación y configuración separadas para producción", () => {
  process.env.VERCEL_ENV = "production";
  process.env.SUPABASE_DEV_PROJECT_REF = "nrxzcgdmvyrzhijcygdk";
  process.env.SUPABASE_PROD_PROJECT_REF = "tuyaiymnhzmylanbkaqq";
  process.env.NEXT_PUBLIC_APP_URL = "https://finanzas-app-olive-six.vercel.app";
  process.env.ENABLE_GOOGLE_AUTH_DEV = "true";
  configure("tuyaiymnhzmylanbkaqq");
  delete process.env.FINANZA_PRODUCTION_READY;
  delete process.env.ENABLE_GOOGLE_AUTH_PROD;
  assert.equal(googleAuthEnabled(), false);
  process.env.FINANZA_PRODUCTION_READY = "true";
  assert.equal(googleAuthEnabled(), false);
  process.env.ENABLE_GOOGLE_AUTH_PROD = "true";
  assert.equal(googleAuthEnabled(), true);
  process.env.NEXT_PUBLIC_APP_URL = "https://otra-app.example";
  assert.equal(googleAuthEnabled(), false);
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
