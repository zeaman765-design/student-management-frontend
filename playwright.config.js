import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: false,
    workers: 1,
    forbidOnly: Boolean(process.env.CI),
    retries: 0,
    timeout: 30000,
    expect: {
        timeout: 10000
    },
    reporter: "list",
    use: {
        baseURL: "http://localhost:5173",
        channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
        headless: true,
        trace: "on-first-retry",
        screenshot: "only-on-failure",
        video: "off"
    },
    webServer: {
        command: "npm run dev",
        url: "http://localhost:5173",
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
        cwd: "."
    }
});

