import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures/mockApi.js";

test.describe("Administrator Authorization and Administrative Interface Access", () => {
    test("administrator can access all administrative pages", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "admin" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        // 1. Dashboard
        await page.goto("/dashboard");
        await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();

        // 2. Students
        await page.goto("/students");
        await expect(page.getByRole("heading", { name: "Students" })).toBeVisible();

        // 3. Academic Years
        await page.goto("/academic-years");
        await expect(page.getByRole("heading", { name: "Academic Years" })).toBeVisible();

        // 4. Classes
        await page.goto("/classes");
        await expect(page.getByRole("heading", { name: "Classes" })).toBeVisible();

        // 5. Sections
        await page.goto("/sections");
        await expect(page.getByRole("heading", { name: "Sections" })).toBeVisible();

        // 6. Users
        await page.goto("/users");
        await expect(page.getByRole("heading", { name: "User Management" })).toBeVisible();
    });

    test("sidebar navigation displays administrative links for administrators", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "admin" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        await page.goto("/dashboard");

        // All links should be visible for an administrator
        await expect(page.getByRole("link", { name: /Dashboard/i })).toBeVisible();
        await expect(page.getByRole("link", { name: /Profile/i })).toBeVisible();
        await expect(page.getByRole("link", { name: /Students/i })).toBeVisible();
        await expect(page.getByRole("link", { name: /Academic Years/i })).toBeVisible();
        await expect(page.getByRole("link", { name: /Classes/i })).toBeVisible();
        await expect(page.getByRole("link", { name: /Sections/i })).toBeVisible();
        await expect(page.getByRole("link", { name: /Users/i })).toBeVisible();
    });
});

