import { test, expect } from "@playwright/test";
import { setupMockApi, MOCK_STUDENT_RECORD } from "./fixtures/mockApi.js";

test.describe("Student Identity Verification Journey", () => {
    test("unverified user links student record via verification challenge and views own profile", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "unverified", studentId: MOCK_STUDENT_RECORD._id });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        // 1. Visit Profile as unverified user (ensure student ID is not in storage)
        await page.goto("/profile");
        await page.evaluate(() => localStorage.removeItem("astu_student_id"));
        await page.reload();
        await expect(page.getByRole("heading", { name: "Personal Information" })).toBeVisible();

        // Academic card is hidden, verification prompt is shown
        await expect(page.getByRole("heading", { name: "Academic Information" })).not.toBeVisible();
        const verifyLink = page.getByRole("link", { name: /Verify identity →/i });
        await expect(verifyLink).toBeVisible();

        // 2. Click Verify identity link
        await verifyLink.click();
        await expect(page).toHaveURL(/\/verify-student/);
        await expect(page.getByRole("heading", { name: "Student Verification" })).toBeVisible();

        // 3. Test form controls: submit disabled until valid 43-character code and challenge ID
        const submitBtn = page.getByRole("button", { name: /Verify Identity/i });
        await expect(submitBtn).toBeDisabled();

        await page.fill("#challengeId", "ch-test-12345");
        await page.fill("#verificationCode", "shortcode");
        await expect(submitBtn).toBeDisabled();

        // 4. Submit valid 43-character base64url verification code
        const validCode = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOP1"; // exactly 43 chars
        await page.fill("#verificationCode", validCode);
        await expect(submitBtn).toBeEnabled();
        await submitBtn.click();

        // Success panel appears
        await expect(page.getByRole("heading", { name: "Identity Verified Successfully!" })).toBeVisible();

        // Verify astu_student_id was stored in localStorage
        const storedStudentId = await page.evaluate(() => localStorage.getItem("astu_student_id"));
        expect(storedStudentId).toBe(MOCK_STUDENT_RECORD._id);

        // 5. Navigate to profile with updated permissions and verify academic card is visible
        await page.route((url) => url.pathname === "/api/auth/permissions", async (route) => {
            return route.fulfill({ status: 200, json: { permissions: ["students:read:own", "profile:read:own"] } });
        });

        await page.goto("/profile");
        await expect(page).toHaveURL(/\/profile/);

        // Academic Information card is now visible with student record
        const academicCard = page.locator(".academic-record-card");
        await expect(academicCard).toBeVisible();
        await expect(academicCard.getByRole("heading", { name: "Academic Information" })).toBeVisible();
        await expect(academicCard.getByText("ASTU/2026/001")).toBeVisible();
        await expect(academicCard.getByText("Software Engineering")).toBeVisible();
        await expect(academicCard.getByText("Verified Student Record")).toBeVisible();
    });
});
