import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "marketing-tests",
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: "http://127.0.0.1:3287",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "python3 -m http.server 3287 --bind 127.0.0.1 --directory website",
    url: "http://127.0.0.1:3287",
    reuseExistingServer: false,
  },
});
