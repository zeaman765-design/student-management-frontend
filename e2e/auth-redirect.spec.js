import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures/mockApi.js";

test.describe("Authentication and Route Protection", () => {
    test("unauthenticated users attempting to access protected routes are redirected to /login", async ({ page }) => {
        await setupMockApi(page, { role: "unverified" });

        // Ensure no leftover token in localStorage
        await page.addInitScript(() => {
            localStorage.clear();
        });

        // 1. Visit /dashboard without token
        await page.goto("/dashboard");
        await expect(page).toHaveURL(/\/login/);

        // 2. Visit /profile without token
        await page.goto("/profile");
        await expect(page).toHaveURL(/\/login/);

        // 3. Visit /students without token
        await page.goto("/students");
        await expect(page).toHaveURL(/\/login/);

        // 4. Visit /academic-years without token
        await page.goto("/academic-years");
        await expect(page).toHaveURL(/\/login/);

        // 5. Visit /classes without token
        await page.goto("/classes");
        await expect(page).toHaveURL(/\/login/);

        // 6. Visit /sections without token
        await page.goto("/sections");
        await expect(page).toHaveURL(/\/login/);

        // 7. Visit /users without token
        await page.goto("/users");
        await expect(page).toHaveURL(/\/login/);
    });

    test("login form validates credentials and redirects to /dashboard upon successful login", async ({ page }) => {
        await setupMockApi(page, { role: "admin" });

        await page.addInitScript(() => {
            localStorage.clear();
        });

        await page.goto("/login");

        // Verify login heading and brand
        await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible();

        // 1. Submit wrong password
        await page.fill('input[type="email"]', "admin@astu.edu");
        await page.fill('input[type="password"]', "wrongpassword");
        await page.getByRole("button", { name: /Sign in/i }).click();

        await expect(page.getByText("Invalid email or password")).toBeVisible();
        await expect(page).toHaveURL(/\/login/);

        // 2. Submit correct credentials
        await page.fill('input[type="password"]', "validpassword");
        await page.getByRole("button", { name: /Sign in/i }).click();

        // Should redirect to dashboard
        await expect(page).toHaveURL(/\/dashboard/);
        await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();
    });

    test("logout clears session and redirects to /login", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "admin" });

        // Pre-populate authenticated session
        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
            localStorage.setItem("astu_student_id", "stu-to-purge");
        }, { token: mock.token });

        await page.goto("/dashboard");
        await expect(page).toHaveURL(/\/dashboard/);

        // Click Log out button in sidebar
        const logoutButton = page.getByRole("button", { name: /Log out/i });
        await expect(logoutButton).toBeVisible();
        await logoutButton.click();

        // Redirected to /login
        await expect(page).toHaveURL(/\/login/);

        // Verify token and studentId were purged from localStorage
        const storedToken = await page.evaluate(() => localStorage.getItem("token"));
        const storedStudentId = await page.evaluate(() => localStorage.getItem("astu_student_id"));
        expect(storedToken).toBeNull();
        expect(storedStudentId).toBeNull();
    });
});

