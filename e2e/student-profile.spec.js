import { test, expect } from "@playwright/test";
import { setupMockApi, MOCK_STUDENT_RECORD } from "./fixtures/mockApi.js";

test.describe("Student Profile and Own-Record View", () => {
    test("verified student with cached student ID views own academic record", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "student", studentId: MOCK_STUDENT_RECORD._id });

        await page.addInitScript(({ token, studentId }) => {
            localStorage.setItem("token", token);
            localStorage.setItem("astu_student_id", studentId);
        }, { token: mock.token, studentId: MOCK_STUDENT_RECORD._id });

        await page.goto("/profile");

        // 1. Personal Information card is visible
        const personalCard = page.locator(".profile-details-card").filter({ hasText: "Personal Information" });
        await expect(personalCard).toBeVisible();
        await expect(personalCard.getByText("Abebe Kebede")).toBeVisible();
        await expect(personalCard.getByText("student@astu.edu")).toBeVisible();

        // 2. Academic Information card is visible and displays all academic fields
        const academicCard = page.locator(".academic-record-card");
        await expect(academicCard).toBeVisible();
        await expect(academicCard.getByRole("heading", { name: "Academic Information" })).toBeVisible();
        await expect(academicCard.getByText("ASTU/2026/001")).toBeVisible();
        await expect(academicCard.getByText("Software Engineering")).toBeVisible();
        await expect(academicCard.getByText("Year 3")).toBeVisible();
        await expect(academicCard.getByText("Class 3A")).toBeVisible();
        await expect(academicCard.getByText("Section B")).toBeVisible();
        await expect(academicCard.getByText("Verified Student Record")).toBeVisible();

        // 3. Verification prompt is not displayed since student is already verified
        await expect(page.getByText("Link your account to your student record:")).not.toBeVisible();
    });

    test("administrator profile does not display student academic card or verification prompt", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "admin" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        await page.goto("/profile");

        // Personal Information is visible
        const personalCard = page.locator(".profile-details-card").filter({ hasText: "Personal Information" });
        await expect(personalCard).toBeVisible();
        await expect(personalCard.getByText("System Administrator")).toBeVisible();
        await expect(personalCard.getByText("admin@astu.edu")).toBeVisible();

        // Academic Information card and verification prompt must NOT be visible
        await expect(page.getByRole("heading", { name: "Academic Information" })).not.toBeVisible();
        await expect(page.getByText("Link your account to your student record:")).not.toBeVisible();
    });

    test("unverified user sees verification prompt on profile", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "unverified" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        await page.goto("/profile");

        // Academic Information card is not visible
        await expect(page.getByRole("heading", { name: "Academic Information" })).not.toBeVisible();

        // Identity verification prompt IS visible
        await expect(page.getByText("Student Identity Verification")).toBeVisible();
        await expect(page.getByRole("link", { name: /Verify identity →/i })).toBeVisible();
    });
});

