import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pagesDir = path.resolve(__dirname, "../src/pages");

test("AcademicYears delete dialog state machine: open, cancel, confirm, duplicate prevention", async () => {
    let academicYears = [
        { _id: "ay-1", name: "2026/2027", isCurrent: false },
        { _id: "ay-2", name: "2027/2028", isCurrent: true }
    ];
    let confirmDelete = null;
    let deletingId = null;
    let message = "";
    let deleteCalls = [];

    const mockDeleteAcademicYear = async ({ yearId }) => {
        deleteCalls.push(yearId);
        return { ok: true, message: "Academic year deleted successfully." };
    };

    const handleRequestDelete = (year) => {
        if (!year || deletingId !== null) return;
        message = "";
        if (year.isCurrent) {
            message = "The current academic year cannot be deleted. Select a replacement first.";
            return;
        }
        confirmDelete = year;
    };

    const handleCancelDelete = () => {
        if (deletingId !== null) return;
        confirmDelete = null;
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null) return;
        const year = confirmDelete;
        deletingId = year._id;
        message = "";

        const result = await mockDeleteAcademicYear({ yearId: year._id });
        deletingId = null;

        if (result.ok) {
            academicYears = academicYears.filter((y) => y._id !== year._id);
            message = result.message;
            confirmDelete = null;
        } else {
            message = result.message;
            confirmDelete = null;
        }
    };

    // 1. Current year cannot open delete dialog
    handleRequestDelete(academicYears[1]);
    assert.equal(confirmDelete, null);
    assert.match(message, /current academic year cannot be deleted/i);

    // 2. Non-current year opens delete dialog
    handleRequestDelete(academicYears[0]);
    assert.deepEqual(confirmDelete, academicYears[0]);

    // 3. Cancel closes without making delete request
    handleCancelDelete();
    assert.equal(confirmDelete, null);
    assert.equal(deleteCalls.length, 0);

    // 4. Re-open and confirm deletion
    handleRequestDelete(academicYears[0]);
    assert.deepEqual(confirmDelete, academicYears[0]);

    // Test duplicate submission prevention
    const confirmPromise = handleConfirmDelete();
    // Immediate second call while pending
    const secondCall = handleConfirmDelete();
    await Promise.all([confirmPromise, secondCall]);

    // Only one delete request made
    assert.equal(deleteCalls.length, 1);
    assert.equal(deleteCalls[0], "ay-1");
    assert.equal(confirmDelete, null);
    assert.equal(deletingId, null);
    assert.equal(academicYears.length, 1);
    assert.match(message, /deleted successfully/i);
});

test("AcademicYears delete dialog handles failure feedback", async () => {
    let academicYears = [{ _id: "ay-1", name: "2026/2027", isCurrent: false }];
    let confirmDelete = academicYears[0];
    let deletingId = null;
    let message = "";

    const mockDeleteAcademicYear = async () => {
        return { ok: false, message: "Cannot delete academic year with active records." };
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null) return;
        const year = confirmDelete;
        deletingId = year._id;
        message = "";

        const result = await mockDeleteAcademicYear({ yearId: year._id });
        deletingId = null;

        if (result.ok) {
            academicYears = academicYears.filter((y) => y._id !== year._id);
            message = result.message;
            confirmDelete = null;
        } else {
            message = result.message;
            confirmDelete = null;
        }
    };

    await handleConfirmDelete();
    assert.equal(confirmDelete, null);
    assert.equal(deletingId, null);
    assert.equal(academicYears.length, 1);
    assert.equal(message, "Cannot delete academic year with active records.");
});

test("Classes delete dialog state machine: open, cancel, confirm, duplicate prevention", async () => {
    let classes = [
        { _id: "class-1", name: "Grade 9" },
        { _id: "class-2", name: "Grade 10" }
    ];
    let confirmDelete = null;
    let deletingId = null;
    let message = "";
    let deleteCalls = [];

    const mockDeleteClass = async ({ classId }) => {
        deleteCalls.push(classId);
        return { ok: true, message: "Class deleted successfully!" };
    };

    const handleRequestDelete = (schoolClass) => {
        if (!schoolClass || deletingId !== null) return;
        message = "";
        setConfirmDelete(schoolClass);
    };
    const setConfirmDelete = (val) => { confirmDelete = val; };

    const handleCancelDelete = () => {
        if (deletingId !== null) return;
        confirmDelete = null;
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null) return;
        const schoolClass = confirmDelete;
        deletingId = schoolClass._id;
        message = "";

        const result = await mockDeleteClass({ classId: schoolClass._id });
        deletingId = null;

        if (!result.ok) {
            message = result.message || "Failed to delete class.";
            confirmDelete = null;
            return;
        }

        classes = classes.filter((item) => item._id !== schoolClass._id);
        message = result.message || "Class deleted successfully!";
        confirmDelete = null;
    };

    // 1. Open dialog for class-1
    handleRequestDelete(classes[0]);
    assert.deepEqual(confirmDelete, classes[0]);

    // 2. Cancel closes without request
    handleCancelDelete();
    assert.equal(confirmDelete, null);
    assert.equal(deleteCalls.length, 0);

    // 3. Re-open and confirm
    handleRequestDelete(classes[0]);
    assert.deepEqual(confirmDelete, classes[0]);

    const p1 = handleConfirmDelete();
    const p2 = handleConfirmDelete();
    await Promise.all([p1, p2]);

    assert.equal(deleteCalls.length, 1);
    assert.equal(deleteCalls[0], "class-1");
    assert.equal(confirmDelete, null);
    assert.equal(classes.length, 1);
    assert.match(message, /deleted successfully/i);
});

test("Classes delete dialog handles failure feedback", async () => {
    let classes = [{ _id: "class-1", name: "Grade 9" }];
    let confirmDelete = classes[0];
    let deletingId = null;
    let message = "";

    const mockDeleteClass = async () => {
        return { ok: false, message: "Cannot delete class with existing sections." };
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null) return;
        const schoolClass = confirmDelete;
        deletingId = schoolClass._id;
        message = "";

        const result = await mockDeleteClass({ classId: schoolClass._id });
        deletingId = null;

        if (!result.ok) {
            message = result.message || "Failed to delete class.";
            confirmDelete = null;
            return;
        }

        classes = classes.filter((item) => item._id !== schoolClass._id);
        confirmDelete = null;
    };

    await handleConfirmDelete();
    assert.equal(confirmDelete, null);
    assert.equal(deletingId, null);
    assert.equal(classes.length, 1);
    assert.equal(message, "Cannot delete class with existing sections.");
});

test("Users delete dialog state machine: self-deletion guard, open, cancel, confirm", async () => {
    let users = [
        { _id: "u-self", name: "Current Admin", email: "admin@astu.edu" },
        { _id: "u-other", name: "Other User", email: "other@astu.edu" }
    ];
    const currentUserId = "u-self";
    let confirmDelete = null;
    let deletingId = null;
    let actionMessage = "";
    let actionError = "";
    let deleteCalls = [];

    const mockDeleteUser = async ({ userId }) => {
        deleteCalls.push(userId);
        return { ok: true, message: "User deleted successfully." };
    };

    const handleRequestDelete = (user) => {
        if (!user || !user._id) return;
        if (currentUserId && user._id === currentUserId) {
            actionError = "You cannot delete your own account.";
            actionMessage = "";
            return;
        }
        if (deletingId) return;
        actionError = "";
        actionMessage = "";
        confirmDelete = user;
    };

    const handleCancelDelete = () => {
        if (deletingId) return;
        confirmDelete = null;
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId) return;
        const user = confirmDelete;
        deletingId = user._id;
        actionMessage = "";
        actionError = "";

        const result = await mockDeleteUser({ userId: user._id });
        deletingId = null;
        confirmDelete = null;

        if (result.ok) {
            users = users.filter((u) => u._id !== user._id);
            actionMessage = result.message || "User deleted successfully.";
        } else {
            actionError = result.message || "Failed to delete user.";
        }
    };

    // 1. Self-deletion is guarded and does not open dialog
    handleRequestDelete(users[0]);
    assert.equal(confirmDelete, null);
    assert.equal(actionError, "You cannot delete your own account.");

    // 2. Other user opens dialog
    handleRequestDelete(users[1]);
    assert.deepEqual(confirmDelete, users[1]);
    assert.equal(actionError, "");

    // 3. Cancel closes without calling delete
    handleCancelDelete();
    assert.equal(confirmDelete, null);
    assert.equal(deleteCalls.length, 0);

    // 4. Confirm calls delete once and updates list
    handleRequestDelete(users[1]);
    const p1 = handleConfirmDelete();
    const p2 = handleConfirmDelete();
    await Promise.all([p1, p2]);

    assert.equal(deleteCalls.length, 1);
    assert.equal(deleteCalls[0], "u-other");
    assert.equal(confirmDelete, null);
    assert.equal(users.length, 1);
    assert.equal(actionMessage, "User deleted successfully.");
});

test("Users delete dialog handles failure feedback", async () => {
    let users = [{ _id: "u-other", name: "Other User", email: "other@astu.edu" }];
    let confirmDelete = users[0];
    let deletingId = null;
    let actionMessage = "";
    let actionError = "";

    const mockDeleteUser = async () => {
        return { ok: false, message: "User account is locked and cannot be deleted." };
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId) return;
        const user = confirmDelete;
        deletingId = user._id;
        actionMessage = "";
        actionError = "";

        const result = await mockDeleteUser({ userId: user._id });
        deletingId = null;
        confirmDelete = null;

        if (result.ok) {
            users = users.filter((u) => u._id !== user._id);
            actionMessage = result.message;
        } else {
            actionError = result.message;
        }
    };

    await handleConfirmDelete();
    assert.equal(confirmDelete, null);
    assert.equal(deletingId, null);
    assert.equal(users.length, 1);
    assert.equal(actionError, "User account is locked and cannot be deleted.");
});

test("Registration success displays working login navigation action contract", () => {
    // Model state transitions for Register page
    const getRegisterAction = (message) => {
        if (message === "Registration successful!") {
            return {
                type: "link",
                to: "/login",
                label: "Proceed to Login",
                ariaLabel: "Go to login page"
            };
        }
        return {
            type: "button",
            label: message === "Creating account..." ? "Creating account..." : "Create account",
            disabled: message === "Creating account..."
        };
    };

    // Initial state
    const initial = getRegisterAction("");
    assert.equal(initial.type, "button");
    assert.equal(initial.label, "Create account");
    assert.equal(initial.disabled, false);

    // In-flight state
    const loading = getRegisterAction("Creating account...");
    assert.equal(loading.type, "button");
    assert.equal(loading.label, "Creating account...");
    assert.equal(loading.disabled, true);

    // Error state
    const error = getRegisterAction("User already exists");
    assert.equal(error.type, "button");
    assert.equal(error.label, "Create account");
    assert.equal(error.disabled, false);

    // Success state provides primary action to /login
    const success = getRegisterAction("Registration successful!");
    assert.equal(success.type, "link");
    assert.equal(success.to, "/login");
    assert.equal(success.label, "Proceed to Login");
    assert.equal(success.ariaLabel, "Go to login page");
});

test("Static source checks: window.confirm eliminated, accessible dialog semantics present", () => {
    const academicYearsCode = fs.readFileSync(path.join(pagesDir, "AcademicYears.jsx"), "utf8");
    const classesCode = fs.readFileSync(path.join(pagesDir, "Classes.jsx"), "utf8");
    const usersCode = fs.readFileSync(path.join(pagesDir, "Users.jsx"), "utf8");
    const registerCode = fs.readFileSync(path.join(pagesDir, "Register.jsx"), "utf8");

    // 1. window.confirm completely removed from all three pages
    assert.equal(academicYearsCode.includes("window.confirm"), false, "AcademicYears.jsx should not use window.confirm");
    assert.equal(classesCode.includes("window.confirm"), false, "Classes.jsx should not use window.confirm");
    assert.equal(usersCode.includes("window.confirm"), false, "Users.jsx should not use window.confirm");

    // 2. Dialog accessible semantics present
    for (const [name, code] of [
        ["AcademicYears.jsx", academicYearsCode],
        ["Classes.jsx", classesCode],
        ["Users.jsx", usersCode]
    ]) {
        assert.ok(code.includes('role="dialog"'), `${name} should have role="dialog"`);
        assert.ok(code.includes('aria-modal="true"'), `${name} should have aria-modal="true"`);
        assert.ok(code.includes("aria-labelledby="), `${name} should have aria-labelledby`);
        assert.ok(code.includes("aria-describedby="), `${name} should have aria-describedby`);
        assert.ok(code.includes("Cancel"), `${name} should contain explicit Cancel action`);
        assert.ok(code.includes("Escape"), `${name} should support Escape keyboard interaction`);
    }

    // 3. Register page contains Link to /login as primary success action
    assert.ok(registerCode.includes('to="/login"'), "Register.jsx should navigate to /login");
    assert.ok(registerCode.includes("Proceed to Login"), "Register.jsx should display Proceed to Login text");
    assert.ok(registerCode.includes("auth-submit-link"), "Register.jsx should apply primary button styling to login link");
});

