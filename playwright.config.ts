import { defineConfig } from "@playwright/test";

const mockPort = 54321;
const appPort = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  use: { baseURL: `http://127.0.0.1:${appPort}` },
  webServer: [
    {
      command: "node tests/fixtures/mock-supabase.mjs",
      url: `http://127.0.0.1:${mockPort}/auth/v1/user`,
      reuseExistingServer: !process.env.CI,
      env: { MOCK_SUPABASE_PORT: String(mockPort) },
    },
    {
      command: `npm run build && PORT=${appPort} npm run start`,
      url: `http://127.0.0.1:${appPort}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${appPort}`,
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mockPort}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
        SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
      },
    },
  ],
});
