import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures/mockApi.js";

test.describe("User Registration Workflow", () => {
    test("user can navigate to register page, encounter validation errors, and register successfully", async ({ page }) => {
        await setupMockApi(page, { role: "unverified" });

        // Ensure clean state
        await page.addInitScript(() => {
            localStorage.clear();
        });

        // 1. Visit Login and click registration link
        await page.goto("/login");
        await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible();

        const registerLink = page.getByRole("link", { name: "Create an account" });
        await expect(registerLink).toBeVisible();
        await registerLink.click();

        await expect(page).toHaveURL(/\/register/);
        await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();

        // 2. Submit form with existing email conflict
        await page.fill("#register-name", "Duplicate User");
        await page.fill("#register-email", "existing@astu.edu");
        await page.fill("#register-password", "SecurePassword123!");
        await page.getByRole("button", { name: /Create account/i }).click();

        await expect(page.getByText("Email already exists")).toBeVisible();

        // 3. Fix email and submit valid registration
        await page.fill("#register-email", "freshuser@astu.edu");
        await page.getByRole("button", { name: /Create account/i }).click();

        // Expect success state
        await expect(page.getByText("Registration successful!")).toBeVisible();

        // Link to proceed to login is visible
        const proceedLink = page.getByRole("link", { name: "Go to login page" });
        await expect(proceedLink).toBeVisible();
        await proceedLink.click();

        // Navigates back to /login
        await expect(page).toHaveURL(/\/login/);
        await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible();
    });
});

