import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures/mockApi.js";

test.describe("Student Role Authorization and Boundary Enforcement", () => {
    test("student user cannot access administrator-only pages", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "student" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        // 1. Student visiting /students
        await page.goto("/students");
        await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
        await expect(page.getByText("Your account does not have permission to view this page.")).toBeVisible();

        // 2. Student visiting /academic-years
        await page.goto("/academic-years");
        await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

        // 3. Student visiting /classes
        await page.goto("/classes");
        await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

        // 4. Student visiting /sections
        await page.goto("/sections");
        await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

        // 5. Student visiting /users
        await page.goto("/users");
        await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    });

    test("sidebar navigation hides administrative links for student users", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "student" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        await page.goto("/dashboard");

        // Allowed navigation links
        await expect(page.getByRole("link", { name: /Dashboard/i })).toBeVisible();
        await expect(page.getByRole("link", { name: /Profile/i })).toBeVisible();

        // Administrative navigation links must NOT be present
        await expect(page.getByRole("link", { name: /Students/i })).not.toBeVisible();
        await expect(page.getByRole("link", { name: /Academic Years/i })).not.toBeVisible();
        await expect(page.getByRole("link", { name: /Classes/i })).not.toBeVisible();
        await expect(page.getByRole("link", { name: /Sections/i })).not.toBeVisible();
        await expect(page.getByRole("link", { name: /Users/i })).not.toBeVisible();
    });
});

