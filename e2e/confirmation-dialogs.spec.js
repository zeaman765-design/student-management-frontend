import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures/mockApi.js";

test.describe("Accessible Confirmation Dialogs and Deletion Safeguards", () => {
    test("AcademicYears delete dialog supports identification, cancellation, Escape key, and confirmation", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "admin" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        await page.goto("/academic-years");
        await expect(page.getByRole("heading", { name: "Academic Years" })).toBeVisible();

        // 1. Current year (2026/2027) is protected and shows "Current year" label instead of delete button
        const currentYearRow = page.locator("tr", { hasText: "2026/2027" });
        await expect(currentYearRow.locator(".academic-year-current-label")).toBeVisible();
        await expect(currentYearRow.locator(".delete-academic-year-button")).not.toBeVisible();

        // 2. Non-current year (2027/2028) has delete button
        const nonCurrentRow = page.locator("tr", { hasText: "2027/2028" });
        const deleteButton = nonCurrentRow.locator(".delete-academic-year-button");
        await expect(deleteButton).toBeVisible();

        // Click delete to open dialog
        await deleteButton.click();

        // Verify in-DOM dialog semantics and target identification
        const dialog = page.locator('[role="dialog"][aria-modal="true"]');
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole("heading", { name: "Delete Academic Year" })).toBeVisible();
        await expect(dialog.getByText("Are you sure you want to delete 2027/2028?")).toBeVisible();

        // 3. Click Cancel: dialog closes, no delete request dispatched
        const cancelButton = dialog.getByRole("button", { name: "Cancel" });
        await cancelButton.click();
        await expect(dialog).not.toBeVisible();
        expect(mock.deleteCalls.length).toBe(0);

        // 4. Test keyboard Escape key dismisses dialog
        await deleteButton.click();
        await expect(dialog).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog).not.toBeVisible();
        expect(mock.deleteCalls.length).toBe(0);

        // 5. Test Confirm deletion
        await deleteButton.click();
        await expect(dialog).toBeVisible();
        const confirmButton = dialog.getByRole("button", { name: "Delete" });
        await confirmButton.click();

        // Dialog closes, row is removed, and success feedback is displayed
        await expect(dialog).not.toBeVisible();
        await expect(page.locator("tr", { hasText: "2027/2028" })).not.toBeVisible();
        await expect(page.getByText("Academic year deleted successfully.")).toBeVisible();
        expect(mock.deleteCalls.length).toBe(1);
        expect(mock.deleteCalls[0].id).toBe("ay-2");
    });

    test("Users management enforces self-deletion protection and accessible confirmation for other accounts", async ({ page }) => {
        const mock = await setupMockApi(page, { role: "admin" });

        await page.addInitScript(({ token }) => {
            localStorage.setItem("token", token);
        }, { token: mock.token });

        await page.goto("/users");
        await expect(page.getByRole("heading", { name: "User Management" })).toBeVisible();

        // 1. Self-deletion protection: current logged-in admin has protected label and no delete button
        const selfRow = page.locator("tr", { hasText: "System Administrator" });
        await expect(selfRow.locator(".self-user-label")).toBeVisible();
        await expect(selfRow.locator(".delete-user-button")).not.toBeVisible();

        // 2. Another user row has delete button
        const otherUserRow = page.locator("tr", { hasText: "Obsolete User" });
        const deleteUserButton = otherUserRow.locator(".delete-user-button");
        await expect(deleteUserButton).toBeVisible();

        // Click delete to open confirmation dialog
        await deleteUserButton.click();

        const dialog = page.locator('[role="dialog"][aria-modal="true"]');
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole("heading", { name: "Delete User" })).toBeVisible();
        await expect(dialog.getByText('Are you sure you want to delete user "Obsolete User" (obsolete@astu.edu)?')).toBeVisible();

        // Click Cancel: dialog closes, no delete request dispatched
        await dialog.getByRole("button", { name: "Cancel" }).click();
        await expect(dialog).not.toBeVisible();
        expect(mock.deleteCalls.filter((c) => c.type === "user").length).toBe(0);

        // Re-open and Confirm deletion
        await deleteUserButton.click();
        await expect(dialog).toBeVisible();
        await dialog.getByRole("button", { name: "Delete" }).click();

        await expect(dialog).not.toBeVisible();
        await expect(page.locator("tr", { hasText: "Obsolete User" })).not.toBeVisible();
        await expect(page.getByText("User deleted successfully.")).toBeVisible();
        expect(mock.deleteCalls.filter((c) => c.type === "user").length).toBe(1);
    });
});

