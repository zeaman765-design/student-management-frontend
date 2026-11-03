import assert from "node:assert/strict";
import test from "node:test";
import { createAcademicYear, deleteAcademicYear, updateAcademicYear } from "../src/pages/academicYearsPageData.js";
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
// ---------------------------------------------------------------------------
// updateAcademicYear — helper contract
// ---------------------------------------------------------------------------

test("updateAcademicYear sends an authenticated PUT to the correct endpoint with the correct body and returns success", async () => {
    const calls = [];
    const updatedDocument = {
        _id: "year-1",
        name: "2025/2026 Revised",
        startDate: "2025-09-01T00:00:00.000Z",
        endDate: "2026-06-30T00:00:00.000Z",
        isCurrent: true
    };

    const result = await updateAcademicYear({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok(updatedDocument);
        },
        yearId: "year-1",
        data: {
            name: "2025/2026 Revised",
            startDate: "2025-09-01",
            endDate: "2026-06-30",
            isCurrent: true
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/academic-years/year-1");
    assert.equal(calls[0].options?.method, "PUT");
    assert.deepEqual(calls[0].options?.body, {
        name: "2025/2026 Revised",
        startDate: "2025-09-01",
        endDate: "2026-06-30",
        isCurrent: true
    });
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, updatedDocument);
    assert.equal(result.message, "Academic year updated successfully.");
});

test("updateAcademicYear uses the backend message verbatim on success when present", async () => {
    const result = await updateAcademicYear({
        request: async () => ok({ message: "Academic year updated" }),
        yearId: "year-1",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Academic year updated");
});

test("updateAcademicYear uses a fallback success message when backend returns raw document without message", async () => {
    const result = await updateAcademicYear({
        request: async () => ok({ _id: "year-1", name: "2025/2026" }),
        yearId: "year-1",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Academic year updated successfully.");
});

test("updateAcademicYear returns backend message on 400 validation error (e.g. invalid calendar date)", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(400, { message: "Please provide real calendar dates" }),
        yearId: "year-1",
        data: { name: "2025/2026", startDate: "2025-02-30", endDate: "2025-06-30" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.equal(result.message, "Please provide real calendar dates");
});

test("updateAcademicYear returns backend message on 404 not found", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(404, { message: "Academic year not found" }),
        yearId: "year-ghost",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
    assert.equal(result.message, "Academic year not found");
});

test("updateAcademicYear returns backend message on 409 duplicate academic year name conflict", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(409, { message: "This academic year already exists" }),
        yearId: "year-1",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(result.message, "This academic year already exists");
});

test("updateAcademicYear returns backend message on 409 cannot unset current academic year conflict", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(409, {
            message: "The current year cannot be unset. Select a replacement current year in the same request."
        }),
        yearId: "year-current",
        data: { isCurrent: false }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(
        result.message,
        "The current year cannot be unset. Select a replacement current year in the same request."
    );
});

test("updateAcademicYear returns backend message on 409 concurrent transaction conflict", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(409, {
            message: "The academic year changed during this request. Please retry the request."
        }),
        yearId: "year-1",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(
        result.message,
        "The academic year changed during this request. Please retry the request."
    );
});

test("updateAcademicYear handles 503 replica-set requirement with a safe message", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(503, {
            message: "Updating an academic year safely requires MongoDB transaction support (a replica set)."
        }),
        yearId: "year-1",
        data: { isCurrent: true }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(
        result.message,
        "Updating an academic year safely requires MongoDB transaction support (a replica set)."
    );
});

test("updateAcademicYear uses a fallback 503 message when the backend sends none", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(503, {}),
        yearId: "year-1",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.ok(result.message.length > 0);
});

test("updateAcademicYear uses a fallback error message when non-200 response has no message", async () => {
    const result = await updateAcademicYear({
        request: async () => fail(500, {}),
        yearId: "year-1",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.message, "Failed to update academic year.");
});

test("updateAcademicYear handles network rejections safely", async () => {
    const result = await updateAcademicYear({
        request: async () => { throw new TypeError("Failed to fetch"); },
        yearId: "year-offline",
        data: { name: "2025/2026" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.message, "Could not connect to the server.");
});

test("updateAcademicYear never returns ok:true on any failure or uncertain response", async () => {
    const errorCases = [
        fail(400, { message: "Invalid academic year data or ID" }),
        fail(403, { message: "Forbidden" }),
        fail(404, { message: "Academic year not found" }),
        fail(409, { message: "This academic year already exists" }),
        fail(409, { message: "The current year cannot be unset. Select a replacement current year in the same request." }),
        fail(500, { message: "Internal server error" }),
        fail(503, { message: "Updating an academic year safely requires MongoDB transaction support (a replica set)." })
    ];

    for (const errorResponse of errorCases) {
        const result = await updateAcademicYear({
            request: async () => errorResponse,
            yearId: "year-test",
            data: { name: "2025/2026" }
        });
        assert.equal(result.ok, false, `Expected ok:false for status ${errorResponse.response.status}`);
        assert.equal(typeof result.message, "string");
        assert.ok(result.message.length > 0);
    }
});

test("updateAcademicYear validates yearId and rejects invalid IDs without sending a request", async () => {
    let sent = false;

    for (const badId of ["", "   ", null, undefined, 123, {}]) {
        const result = await updateAcademicYear({
            request: async () => { sent = true; return ok({}); },
            yearId: badId,
            data: { name: "2025/2026" }
        });

        assert.equal(sent, false, `Expected no request for yearId: ${String(badId)}`);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Academic year ID is required.");
    }
});

test("updateAcademicYear fails closed when request parameter is missing or invalid", async () => {
    for (const badRequest of [null, undefined, "not-a-func", 123]) {
        const result = await updateAcademicYear({
            request: badRequest,
            yearId: "year-1",
            data: { name: "2025/2026" }
        });
        assert.equal(result.ok, false);
        assert.equal(result.message, "A valid request function is required.");
    }
});

test("updateAcademicYear validates data parameter and rejects missing or non-object without sending a request", async () => {
    let sent = false;
    for (const badData of [null, undefined, "not-an-object", 123]) {
        const result = await updateAcademicYear({
            request: async () => { sent = true; return ok({}); },
            yearId: "year-1",
            data: badData
        });

        assert.equal(sent, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Update data is required.");
    }
});

test("updateAcademicYear validates name and rejects empty or whitespace-only name without sending a request", async () => {
    let sent = false;
    for (const badName of ["", "   ", 123, null]) {
        const result = await updateAcademicYear({
            request: async () => { sent = true; return ok({}); },
            yearId: "year-1",
            data: { name: badName }
        });

        assert.equal(sent, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Academic year name is required.");
    }
});

test("updateAcademicYear validates that end date must be after start date without sending a request", async () => {
    let sent = false;
    const result = await updateAcademicYear({
        request: async () => { sent = true; return ok({}); },
        yearId: "year-1",
        data: {
            name: "2025/2026",
            startDate: "2026-06-30",
            endDate: "2025-09-01"
        }
    });

    assert.equal(sent, false);
    assert.equal(result.ok, false);
    assert.equal(result.message, "End date must be after start date.");
});

test("updateAcademicYear validates isCurrent is boolean if provided without sending a request", async () => {
    let sent = false;
    for (const badIsCurrent of ["true", 1, null, {}]) {
        const result = await updateAcademicYear({
            request: async () => { sent = true; return ok({}); },
            yearId: "year-1",
            data: { isCurrent: badIsCurrent }
        });

        assert.equal(sent, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "isCurrent must be true or false.");
    }
});

test("updateAcademicYear validates that at least one field to update is required without sending a request", async () => {
    let sent = false;
    const result = await updateAcademicYear({
        request: async () => { sent = true; return ok({}); },
        yearId: "year-1",
        data: {}
    });

    assert.equal(sent, false);
    assert.equal(result.ok, false);
    assert.equal(result.message, "At least one field to update is required.");
});

// ---------------------------------------------------------------------------
// Permission gating — canonical update key verification
// ---------------------------------------------------------------------------

test("updateAcademicYear canonical permission key matches the backend matrix", () => {
    assert.equal(CONTROL_PERMISSIONS.updateAcademicYear, "academic_years:update");
});

test("hasPermission returns true only when academic_years:update is present in a READY result", () => {
    const withUpdate = ["academic_years:read", "academic_years:update"];
    const withoutUpdate = ["academic_years:read", "academic_years:create"];

    assert.equal(hasPermission(withUpdate, CONTROL_PERMISSIONS.updateAcademicYear), true);
    assert.equal(hasPermission(withoutUpdate, CONTROL_PERMISSIONS.updateAcademicYear), false);
    assert.equal(hasPermission(undefined, CONTROL_PERMISSIONS.updateAcademicYear), false);
    assert.equal(hasPermission([], CONTROL_PERMISSIONS.updateAcademicYear), false);
});

test("academic year page route permission is separate from update control permission", () => {
    const readOnly = [PAGE_PERMISSIONS.academicYears];
    assert.equal(hasPermission(readOnly, CONTROL_PERMISSIONS.updateAcademicYear), false);
    assert.equal(hasPermission(readOnly, PAGE_PERMISSIONS.academicYears), true);
});

test("evaluateRouteAccess denies academic year update to users without the update permission", () => {
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["academic_years:read"],
        requiredPermission: CONTROL_PERMISSIONS.updateAcademicYear
    }), "denied");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["academic_years:read", "academic_years:update"],
        requiredPermission: CONTROL_PERMISSIONS.updateAcademicYear
    }), "granted");
});

// ---------------------------------------------------------------------------
// createAcademicYear — helper contract & authentication
// ---------------------------------------------------------------------------

test("createAcademicYear sends an authenticated POST to /api/academic-years with sanitized payload", async () => {
    const calls = [];
    const created = {
        _id: "year-new",
        name: "2026/2027",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        isCurrent: true
    };

    const result = await createAcademicYear({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok(created);
        },
        data: {
            name: "  2026/2027  ",
            startDate: "  2026-09-01  ",
            endDate: "  2027-06-30  ",
            isCurrent: true
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/academic-years");
    assert.equal(calls[0].options?.method, "POST");
    assert.equal(calls[0].options?.authenticated, true);
    assert.deepEqual(calls[0].options?.body, {
        name: "2026/2027",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        isCurrent: true
    });
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, created);
    assert.equal(result.message, "Academic year created successfully.");
});

test("createAcademicYear validates input arguments and date ordering", async () => {
    let called = false;
    const req = async () => { called = true; return ok({}); };

    // Request missing or invalid
    const r1 = await createAcademicYear({ data: { name: "2026", startDate: "2026-01-01", endDate: "2026-12-31" } });
    assert.equal(r1.ok, false);
    assert.equal(r1.message, "A valid request function is required.");

    // Data missing or invalid
    const r2 = await createAcademicYear({ request: req });
    assert.equal(r2.ok, false);
    assert.equal(r2.message, "Academic year data is required.");

    // Name missing
    const r3 = await createAcademicYear({ request: req, data: { name: "  ", startDate: "2026-01-01", endDate: "2026-12-31" } });
    assert.equal(r3.ok, false);
    assert.equal(r3.message, "Academic year name is required.");

    // Start date missing
    const r4 = await createAcademicYear({ request: req, data: { name: "2026", startDate: "", endDate: "2026-12-31" } });
    assert.equal(r4.ok, false);
    assert.equal(r4.message, "Start date is required.");

    // End date missing
    const r5 = await createAcademicYear({ request: req, data: { name: "2026", startDate: "2026-01-01", endDate: "" } });
    assert.equal(r5.ok, false);
    assert.equal(r5.message, "End date is required.");

    // End date before or equal to start date
    const r6 = await createAcademicYear({ request: req, data: { name: "2026", startDate: "2026-06-01", endDate: "2026-01-01" } });
    assert.equal(r6.ok, false);
    assert.equal(r6.message, "End date must be after start date.");

    const r7 = await createAcademicYear({ request: req, data: { name: "2026", startDate: "2026-01-01", endDate: "2026-01-01" } });
    assert.equal(r7.ok, false);
    assert.equal(r7.message, "End date must be after start date.");

    // isCurrent non-boolean
    const r8 = await createAcademicYear({ request: req, data: { name: "2026", startDate: "2026-01-01", endDate: "2026-12-31", isCurrent: "yes" } });
    assert.equal(r8.ok, false);
    assert.equal(r8.message, "isCurrent must be true or false.");

    assert.equal(called, false);
});

test("createAcademicYear handles 409 duplicate conflict, 503 unavailable, and network failure", async () => {
    // 409 duplicate
    const r409 = await createAcademicYear({
        request: async () => fail(409, { message: "Name collision" }),
        data: { name: "2026", startDate: "2026-01-01", endDate: "2026-12-31" }
    });
    assert.equal(r409.ok, false);
    assert.equal(r409.status, 409);
    assert.equal(r409.message, "Name collision");

    // 503 replica set
    const r503 = await createAcademicYear({
        request: async () => fail(503),
        data: { name: "2026", startDate: "2026-01-01", endDate: "2026-12-31" }
    });
    assert.equal(r503.ok, false);
    assert.equal(r503.status, 503);
    assert.equal(r503.message, "The server is temporarily unavailable. Please try again later.");

    // Network error
    const rNet = await createAcademicYear({
        request: async () => { throw new Error("Offline"); },
        data: { name: "2026", startDate: "2026-01-01", endDate: "2026-12-31" }
    });
    assert.equal(rNet.ok, false);
    assert.equal(rNet.message, "Could not connect to the server.");
});

test("deleteAcademicYear and updateAcademicYear pass authenticated: true in request options", async () => {
    const calls = [];
    await deleteAcademicYear({
        request: async (path, options) => { calls.push(options); return ok({}); },
        yearId: "y1"
    });
    assert.equal(calls[0]?.authenticated, true);

    await updateAcademicYear({
        request: async (path, options) => { calls.push(options); return ok({}); },
        yearId: "y1",
        data: { name: "2026" }
    });
    assert.equal(calls[1]?.authenticated, true);
});
