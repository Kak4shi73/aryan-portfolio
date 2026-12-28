import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3217";
export default defineConfig({
  testMatch: "tests/*.spec.ts",
  use: { baseURL, channel: "chrome" },
  webServer: {
    env: { PORTFOLIO_DATA_DIR: ".portfolio/tests" },
    command: "npm run start -- --hostname 127.0.0.1 --port 3217",
    url: baseURL,
  },
});
