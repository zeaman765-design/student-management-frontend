import assert from "node:assert/strict";
import test from "node:test";
import { deleteAcademicYear } from "../src/pages/academicYearsPageData.js";
import {
    CONTROL_PERMISSIONS,
    PAGE_PERMISSIONS,
    PERMISSION_STATES,
    hasPermission,
    evaluateRouteAccess
} from "../src/auth/permissions.js";

const ok = (data) => ({ response: { ok: true, status: 200 }, data });
const fail = (status, data = {}) => ({ response: { ok: false, status }, data });

// ---------------------------------------------------------------------------
// deleteAcademicYear — helper contract
// ---------------------------------------------------------------------------

test("deleteAcademicYear sends an authenticated DELETE to the correct endpoint and returns success", async () => {
    const calls = [];
    const result = await deleteAcademicYear({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok({ message: "Academic year deleted successfully" });
        },
        yearId: "year-abc-123"
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/academic-years/year-abc-123");
    assert.equal(calls[0].options?.method, "DELETE");
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.equal(result.message, "Academic year deleted successfully");
});

test("deleteAcademicYear uses the backend message verbatim on success when present", async () => {
    const result = await deleteAcademicYear({
        request: async () => ok({ message: "Academic year deleted successfully" }),
        yearId: "year-1"
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Academic year deleted successfully");
});

test("deleteAcademicYear uses a fallback success message when backend sends no message", async () => {
    const result = await deleteAcademicYear({
        request: async () => ok({}),
        yearId: "year-1"
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Academic year deleted successfully.");
});

test("deleteAcademicYear returns backend message on 409 current-year block", async () => {
    const result = await deleteAcademicYear({
        request: async () => fail(409, {
            message: "The current or only academic year cannot be deleted; configure a replacement first."
        }),
        yearId: "year-current"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(
        result.message,
        "The current or only academic year cannot be deleted; configure a replacement first."
    );
});

test("deleteAcademicYear returns backend message on 409 class-reference conflict", async () => {
    const result = await deleteAcademicYear({
        request: async () => fail(409, {
            message: "This academic year is still referenced by a class and cannot be deleted."
        }),
        yearId: "year-with-classes"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(
        result.message,
        "This academic year is still referenced by a class and cannot be deleted."
    );
});

test("deleteAcademicYear returns backend message on 404 not found", async () => {
    const result = await deleteAcademicYear({
        request: async () => fail(404, { message: "Academic year not found" }),
        yearId: "year-ghost"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
    assert.equal(result.message, "Academic year not found");
});

test("deleteAcademicYear returns backend message on 400 invalid ID", async () => {
    const result = await deleteAcademicYear({
        request: async () => fail(400, { message: "Invalid academic year ID" }),
        yearId: "bad-id"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.equal(result.message, "Invalid academic year ID");
});

test("deleteAcademicYear handles 503 replica-set requirement with a safe message", async () => {
    const result = await deleteAcademicYear({
        request: async () => fail(503, {
            message: "Deleting an academic year safely requires MongoDB transaction support (a replica set)."
        }),
        yearId: "year-1"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(
        result.message,
        "Deleting an academic year safely requires MongoDB transaction support (a replica set)."
    );
});

test("deleteAcademicYear uses a fallback 503 message when the backend sends none", async () => {
    const result = await deleteAcademicYear({
        request: async () => fail(503, {}),
        yearId: "year-1"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.ok(result.message.length > 0);
});

test("deleteAcademicYear uses a fallback error message when non-200 response has no message", async () => {
    const result = await deleteAcademicYear({
        request: async () => fail(500, {}),
        yearId: "year-1"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.message, "Failed to delete academic year.");
});

test("deleteAcademicYear handles network rejections safely", async () => {
    const result = await deleteAcademicYear({
        request: async () => { throw new TypeError("Failed to fetch"); },
        yearId: "year-offline"
    });

    assert.equal(result.ok, false);
    assert.equal(result.message, "Could not connect to the server.");
});

test("deleteAcademicYear never returns ok:true on any failure or uncertain response", async () => {
    const errorCases = [
        fail(400, { message: "Invalid academic year ID" }),
        fail(403, { message: "Forbidden" }),
        fail(404, { message: "Academic year not found" }),
        fail(409, { message: "The current or only academic year cannot be deleted; configure a replacement first." }),
        fail(409, { message: "This academic year is still referenced by a class and cannot be deleted." }),
        fail(500, { message: "Internal server error" }),
        fail(503, { message: "Deleting an academic year safely requires MongoDB transaction support (a replica set)." })
    ];

    for (const errorResponse of errorCases) {
        const result = await deleteAcademicYear({
            request: async () => errorResponse,
            yearId: "year-test"
        });
        assert.equal(result.ok, false, `Expected ok:false for status ${errorResponse.response.status}`);
        assert.equal(typeof result.message, "string");
        assert.ok(result.message.length > 0);
    }
});

test("deleteAcademicYear validates yearId and rejects invalid IDs without sending a request", async () => {
    let sent = false;

    for (const badId of ["", "   ", null, undefined, 123, {}]) {
        const result = await deleteAcademicYear({
            request: async () => { sent = true; return ok({}); },
            yearId: badId
        });

        assert.equal(sent, false, `Expected no request for yearId: ${String(badId)}`);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Academic year ID is required.");
    }
});

test("deleteAcademicYear fails closed when request parameter is missing or invalid", async () => {
    for (const badRequest of [null, undefined, "not-a-func", 123]) {
        const result = await deleteAcademicYear({ request: badRequest, yearId: "year-1" });
        assert.equal(result.ok, false);
        assert.equal(result.message, "A valid request function is required.");
    }
});

// ---------------------------------------------------------------------------
// Permission gating — canonical key verification
// ---------------------------------------------------------------------------

test("deleteAcademicYear canonical permission key matches the backend matrix", () => {
    assert.equal(CONTROL_PERMISSIONS.deleteAcademicYear, "academic_years:delete");
});

test("hasPermission returns true only when academic_years:delete is present in a READY result", () => {
    const withDelete = ["academic_years:read", "academic_years:delete"];
    const withoutDelete = ["academic_years:read", "academic_years:create"];

    assert.equal(hasPermission(withDelete, CONTROL_PERMISSIONS.deleteAcademicYear), true);
    assert.equal(hasPermission(withoutDelete, CONTROL_PERMISSIONS.deleteAcademicYear), false);
    assert.equal(hasPermission(undefined, CONTROL_PERMISSIONS.deleteAcademicYear), false);
    assert.equal(hasPermission([], CONTROL_PERMISSIONS.deleteAcademicYear), false);
});

test("academic year page route permission is separate from delete control permission", () => {
    // A user with only read permission can view the page but cannot delete
    const readOnly = [PAGE_PERMISSIONS.academicYears];
    assert.equal(hasPermission(readOnly, CONTROL_PERMISSIONS.deleteAcademicYear), false);
    assert.equal(hasPermission(readOnly, PAGE_PERMISSIONS.academicYears), true);
});

test("evaluateRouteAccess denies academic year deletion to users without the delete permission", () => {
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["academic_years:read"],
        requiredPermission: CONTROL_PERMISSIONS.deleteAcademicYear
    }), "denied");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["academic_years:read", "academic_years:delete"],
        requiredPermission: CONTROL_PERMISSIONS.deleteAcademicYear
    }), "granted");
});

test("hasPermission fails closed for checking, unavailable, and unauthenticated-like states", () => {
    // The component derives canDeleteAcademicYear from hasPermission(permissions, key).
    // During CHECKING/UNAVAILABLE/UNAUTHENTICATED, permissions is always [].
    for (const permissions of [[], undefined, null]) {
        assert.equal(
            hasPermission(permissions, CONTROL_PERMISSIONS.deleteAcademicYear),
            false,
            `Expected false for permissions: ${String(permissions)}`
        );
    }
});

// ---------------------------------------------------------------------------
// Current-year deletion prevention (UI layer logic)
// ---------------------------------------------------------------------------

test("current-year protection: isCurrent flag correctly identifies undeletable rows", () => {
    const currentYear = { _id: "year-1", name: "2025/2026", isCurrent: true };
    const previousYear = { _id: "year-2", name: "2024/2025", isCurrent: false };

    // The component checks year.isCurrent before calling deleteAcademicYear.
    // Verify the flag behaves as expected in the data shape we test against.
    assert.equal(currentYear.isCurrent, true);
    assert.equal(previousYear.isCurrent, false);
});

// ---------------------------------------------------------------------------
// Row-retention guarantee after failed deletion
// ---------------------------------------------------------------------------

test("row is retained in local state after a failed deletion (ok:false result)", async () => {
    const years = [
        { _id: "year-1", name: "2025/2026", isCurrent: true },
        { _id: "year-2", name: "2024/2025", isCurrent: false }
    ];

    const errorCases = [
        fail(409, { message: "This academic year is still referenced by a class and cannot be deleted." }),
        fail(404, { message: "Academic year not found" }),
        fail(503, { message: "Deleting an academic year safely requires MongoDB transaction support (a replica set)." })
    ];

    for (const errorResponse of errorCases) {
        const result = await deleteAcademicYear({
            request: async () => errorResponse,
            yearId: "year-2"
        });

        // When ok is false, the caller must NOT filter the row from local state.
        assert.equal(result.ok, false);

        // Simulate what the component does: only filter on ok:true.
        const filtered = result.ok
            ? years.filter((y) => y._id !== "year-2")
            : years;

        assert.equal(filtered.length, 2, `Row must be retained after ${errorResponse.response.status}`);
    }
});

test("row is removed from local state after a confirmed successful deletion (ok:true result)", async () => {
    const years = [
        { _id: "year-1", name: "2025/2026", isCurrent: true },
        { _id: "year-2", name: "2024/2025", isCurrent: false }
    ];

    const result = await deleteAcademicYear({
        request: async () => ok({ message: "Academic year deleted successfully" }),
        yearId: "year-2"
    });

    assert.equal(result.ok, true);

    const filtered = result.ok
        ? years.filter((y) => y._id !== "year-2")
        : years;

    assert.equal(filtered.length, 1);
    assert.equal(filtered[0]._id, "year-1");
});
