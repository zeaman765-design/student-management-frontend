import assert from "node:assert/strict";
import test from "node:test";
import { createClass, deleteClass, updateClass } from "../src/pages/classesPageData.js";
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
// updateClass — helper contract
// ---------------------------------------------------------------------------

test("updateClass sends a PUT to the correct endpoint with the correct body and returns success", async () => {
    const calls = [];
    const updatedDocument = {
        _id: "class-1",
        name: "Grade 10 Revised",
        academicYear: {
            _id: "year-2",
            name: "2026/2027",
            startDate: "2026-09-01T00:00:00.000Z",
            endDate: "2027-06-30T00:00:00.000Z",
            isCurrent: false
        },
        createdBy: {
            _id: "user-1",
            name: "Admin"
        }
    };

    const result = await updateClass({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok(updatedDocument);
        },
        classId: "class-1",
        data: {
            name: "Grade 10 Revised",
            academicYear: "year-2"
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/classes/class-1");
    assert.equal(calls[0].options?.method, "PUT");
    assert.deepEqual(calls[0].options?.body, {
        name: "Grade 10 Revised",
        academicYear: "year-2"
    });
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, updatedDocument);
    assert.equal(result.message, "Class updated successfully.");
});

test("updateClass uses the backend message verbatim on success when present", async () => {
    const result = await updateClass({
        request: async () => ok({
            _id: "class-1",
            name: "Grade 10",
            message: "Class renamed successfully"
        }),
        classId: "class-1",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Class renamed successfully");
});

test("updateClass uses a fallback success message when backend returns raw document without message", async () => {
    const result = await updateClass({
        request: async () => ok({ _id: "class-1", name: "Grade 10" }),
        classId: "class-1",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Class updated successfully.");
});

test("updateClass returns backend message on 400 validation error", async () => {
    const result = await updateClass({
        request: async () => fail(400, { message: "Invalid class ID" }),
        classId: "bad-id",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.equal(result.message, "Invalid class ID");
});

test("updateClass returns backend message on 404 not found", async () => {
    const result = await updateClass({
        request: async () => fail(404, { message: "Class not found" }),
        classId: "class-missing",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
    assert.equal(result.message, "Class not found");
});

test("updateClass returns backend message on 409 duplicate class name conflict", async () => {
    const result = await updateClass({
        request: async () => fail(409, {
            message: "This class already exists for that academic year"
        }),
        classId: "class-1",
        data: { name: "Grade 10 Existing" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(
        result.message,
        "This class already exists for that academic year"
    );
});

test("updateClass returns backend message on 409 academic-year reassignment conflict", async () => {
    const result = await updateClass({
        request: async () => fail(409, {
            message: "Cannot change academic year of a class that has sections or students assigned to it"
        }),
        classId: "class-1",
        data: { academicYear: "year-new" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(
        result.message,
        "Cannot change academic year of a class that has sections or students assigned to it"
    );
});

test("updateClass returns backend message on 409 concurrent transaction conflict", async () => {
    const result = await updateClass({
        request: async () => fail(409, {
            message: "The class changed during update. Please retry the request."
        }),
        classId: "class-1",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(
        result.message,
        "The class changed during update. Please retry the request."
    );
});

test("updateClass handles 503 replica-set requirement with a safe message", async () => {
    const result = await updateClass({
        request: async () => fail(503, {
            message: "Updating a class safely requires MongoDB transaction support (a replica set)."
        }),
        classId: "class-1",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(
        result.message,
        "Updating a class safely requires MongoDB transaction support (a replica set)."
    );
});

test("updateClass uses a fallback 503 message when the backend sends none", async () => {
    const result = await updateClass({
        request: async () => fail(503),
        classId: "class-1",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(
        result.message,
        "The server is temporarily unavailable. Please try again later."
    );
});

test("updateClass uses a fallback error message when non-200 response has no message", async () => {
    const result = await updateClass({
        request: async () => fail(500),
        classId: "class-1",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.message, "Failed to update class.");
});

test("updateClass handles network rejections safely", async () => {
    const result = await updateClass({
        request: async () => { throw new TypeError("Failed to fetch"); },
        classId: "class-1",
        data: { name: "Grade 10" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, undefined);
    assert.equal(result.message, "Could not connect to the server.");
});

test("updateClass never returns ok:true on any failure or uncertain response", async () => {
    const responses = [
        fail(400, { message: "Invalid class ID" }),
        fail(404, { message: "Class not found" }),
        fail(409, { message: "Conflict" }),
        fail(500, { message: "Server error" }),
        fail(503, { message: "Unavailable" }),
        null,
        undefined,
        {},
        { response: null }
    ];

    for (const r of responses) {
        const result = await updateClass({
            request: async () => r,
            classId: "class-1",
            data: { name: "Grade 10" }
        });
        assert.equal(result.ok, false, `Expected ok:false for ${JSON.stringify(r)}`);
    }
});

// ---------------------------------------------------------------------------
// Pre-flight parameter validation
// ---------------------------------------------------------------------------

test("updateClass validates classId and rejects invalid IDs without sending a request", async () => {
    const invalidIds = ["", "   ", null, undefined, 123, {}, []];
    for (const classId of invalidIds) {
        let called = false;
        const result = await updateClass({
            request: async () => { called = true; return ok({}); },
            classId,
            data: { name: "Grade 10" }
        });

        assert.equal(called, false, `Expected no request for classId: ${JSON.stringify(classId)}`);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Class ID is required.");
    }
});

test("updateClass fails closed when request parameter is missing or invalid", async () => {
    for (const request of [null, undefined, "not-a-fn", 42, {}]) {
        const result = await updateClass({
            request,
            classId: "class-1",
            data: { name: "Grade 10" }
        });

        assert.equal(result.ok, false);
        assert.equal(result.message, "A valid request function is required.");
    }
});

test("updateClass validates data parameter and rejects missing or non-object without sending a request", async () => {
    for (const data of [null, undefined, "string", 42]) {
        let called = false;
        const result = await updateClass({
            request: async () => { called = true; return ok({}); },
            classId: "class-1",
            data
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Update data is required.");
    }
});

test("updateClass validates name and rejects empty or whitespace-only name without sending a request", async () => {
    for (const name of ["", "   ", null, 123, true]) {
        let called = false;
        const result = await updateClass({
            request: async () => { called = true; return ok({}); },
            classId: "class-1",
            data: { name }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Class name is required.");
    }
});

test("updateClass validates academicYear and rejects empty or whitespace-only without sending a request", async () => {
    for (const academicYear of ["", "   ", null, 123, true]) {
        let called = false;
        const result = await updateClass({
            request: async () => { called = true; return ok({}); },
            classId: "class-1",
            data: { academicYear }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Academic year selection is required.");
    }
});

test("updateClass validates that at least one field to update is required without sending a request", async () => {
    let called = false;
    const result = await updateClass({
        request: async () => { called = true; return ok({}); },
        classId: "class-1",
        data: {}
    });

    assert.equal(called, false);
    assert.equal(result.ok, false);
    assert.equal(result.message, "At least one field to update is required.");
});

// ---------------------------------------------------------------------------
// Permission checks and canonical keys
// ---------------------------------------------------------------------------

test("CONTROL_PERMISSIONS.updateClass uses the canonical classes:update key", () => {
    assert.equal(CONTROL_PERMISSIONS.updateClass, "classes:update");
});

test("hasPermission returns true only when classes:update is present in a READY result", () => {
    assert.equal(hasPermission(["classes:update"], CONTROL_PERMISSIONS.updateClass), true);
    assert.equal(hasPermission(["classes:read"], CONTROL_PERMISSIONS.updateClass), false);
    assert.equal(hasPermission([], CONTROL_PERMISSIONS.updateClass), false);
    assert.equal(hasPermission(null, CONTROL_PERMISSIONS.updateClass), false);
    assert.equal(hasPermission(undefined, CONTROL_PERMISSIONS.updateClass), false);
});

test("classes page route permission is separate from update control permission", () => {
    assert.equal(PAGE_PERMISSIONS.classes, "classes:read");
    assert.notEqual(PAGE_PERMISSIONS.classes, CONTROL_PERMISSIONS.updateClass);
});

test("evaluateRouteAccess denies class update to users without the update permission", () => {
    const denied = evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["classes:read"],
        requiredPermission: CONTROL_PERMISSIONS.updateClass
    });
    assert.equal(denied, "denied");

    const granted = evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["classes:read", "classes:update"],
        requiredPermission: CONTROL_PERMISSIONS.updateClass
    });
    assert.equal(granted, "granted");
});

// ---------------------------------------------------------------------------
// Local state integrity guarantees (UI layer simulation)
// ---------------------------------------------------------------------------

test("row is retained unchanged in local state after a failed update (ok:false result)", async () => {
    const existingClasses = [
        { _id: "class-1", name: "Grade 10", academicYear: { _id: "year-1", name: "2025/2026" } },
        { _id: "class-2", name: "Grade 11", academicYear: { _id: "year-1", name: "2025/2026" } }
    ];

    const errorCases = [
        fail(409, { message: "Cannot change academic year of a class that has sections or students assigned to it" }),
        fail(409, { message: "This class already exists for that academic year" }),
        fail(404, { message: "Class not found" }),
        fail(503, { message: "Updating a class safely requires MongoDB transaction support (a replica set)." })
    ];

    for (const errorResponse of errorCases) {
        const result = await updateClass({
            request: async () => errorResponse,
            classId: "class-1",
            data: { name: "Grade 10 Conflicted", academicYear: "year-2" }
        });

        assert.equal(result.ok, false);

        // Component only updates local state when result.ok is true
        const updatedClasses = result.ok
            ? existingClasses.map((c) => (c._id === result.data._id ? result.data : c))
            : existingClasses;

        assert.equal(updatedClasses.length, 2);
        assert.equal(updatedClasses[0].name, "Grade 10");
        assert.equal(updatedClasses[0].academicYear._id, "year-1");
    }
});

test("row is updated in local state after a confirmed successful update (ok:true result)", async () => {
    const existingClasses = [
        { _id: "class-1", name: "Grade 10", academicYear: { _id: "year-1", name: "2025/2026" } },
        { _id: "class-2", name: "Grade 11", academicYear: { _id: "year-1", name: "2025/2026" } }
    ];

    const updatedDocument = {
        _id: "class-1",
        name: "Grade 10 Revised",
        academicYear: { _id: "year-2", name: "2026/2027" }
    };

    const result = await updateClass({
        request: async () => ok(updatedDocument),
        classId: "class-1",
        data: { name: "Grade 10 Revised", academicYear: "year-2" }
    });

    assert.equal(result.ok, true);

    const updatedClasses = result.ok
        ? existingClasses.map((c) => (c._id === result.data._id ? result.data : c))
        : existingClasses;

    assert.equal(updatedClasses.length, 2);
    assert.equal(updatedClasses[0].name, "Grade 10 Revised");
    assert.equal(updatedClasses[0].academicYear._id, "year-2");
    assert.equal(updatedClasses[1].name, "Grade 11");
});

// ---------------------------------------------------------------------------
// createClass — helper contract & authentication
// ---------------------------------------------------------------------------

test("createClass sends an authenticated POST to /api/classes with sanitized payload", async () => {
    const calls = [];
    const created = {
        _id: "class-new",
        name: "Computer Science 1A",
        academicYear: "year-1"
    };

    const result = await createClass({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok(created);
        },
        data: {
            name: "  Computer Science 1A  ",
            academicYear: "  year-1  "
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/classes");
    assert.equal(calls[0].options?.method, "POST");
    assert.equal(calls[0].options?.authenticated, true);
    assert.deepEqual(calls[0].options?.body, {
        name: "Computer Science 1A",
        academicYear: "year-1"
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.data, created);
    assert.equal(result.message, "Class created successfully!");
});

test("createClass validates request, data, and required fields", async () => {
    let called = false;
    const req = async () => { called = true; return ok({}); };

    // Request missing/invalid
    const r1 = await createClass({ data: { name: "CS", academicYear: "y1" } });
    assert.equal(r1.ok, false);
    assert.equal(r1.message, "A valid request function is required.");

    // Data missing/invalid
    const r2 = await createClass({ request: req });
    assert.equal(r2.ok, false);
    assert.equal(r2.message, "Class data is required.");

    // Name missing
    const r3 = await createClass({ request: req, data: { name: "  ", academicYear: "y1" } });
    assert.equal(r3.ok, false);
    assert.equal(r3.message, "Class name is required.");

    // Academic year missing
    const r4 = await createClass({ request: req, data: { name: "CS", academicYear: "  " } });
    assert.equal(r4.ok, false);
    assert.equal(r4.message, "Academic year selection is required.");

    assert.equal(called, false);
});

test("createClass handles 409 duplicate, 503 unavailable, and network failure", async () => {
    // 409
    const r409 = await createClass({
        request: async () => fail(409, { message: "Class already exists in year" }),
        data: { name: "CS", academicYear: "y1" }
    });
    assert.equal(r409.ok, false);
    assert.equal(r409.status, 409);
    assert.equal(r409.message, "Class already exists in year");

    // 503
    const r503 = await createClass({
        request: async () => fail(503),
        data: { name: "CS", academicYear: "y1" }
    });
    assert.equal(r503.ok, false);
    assert.equal(r503.status, 503);
    assert.equal(r503.message, "The server is temporarily unavailable. Please try again later.");

    // Network error
    const rNet = await createClass({
        request: async () => { throw new Error("Offline"); },
        data: { name: "CS", academicYear: "y1" }
    });
    assert.equal(rNet.ok, false);
    assert.equal(rNet.message, "Could not connect to the server.");
});

// ---------------------------------------------------------------------------
// deleteClass — helper contract & authentication
// ---------------------------------------------------------------------------

test("deleteClass sends an authenticated DELETE to /api/classes/:id", async () => {
    const calls = [];
    const result = await deleteClass({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok({ message: "Class deleted successfully" });
        },
        classId: "  class-123  "
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/classes/class-123");
    assert.equal(calls[0].options?.method, "DELETE");
    assert.equal(calls[0].options?.authenticated, true);
    assert.equal(result.ok, true);
    assert.equal(result.message, "Class deleted successfully");
});

test("deleteClass validates classId and request parameters", async () => {
    let called = false;
    const req = async () => { called = true; return ok({}); };

    const r1 = await deleteClass({ classId: "c1" });
    assert.equal(r1.ok, false);
    assert.equal(r1.message, "A valid request function is required.");

    for (const invalidId of [null, undefined, "", "   ", 123]) {
        const r2 = await deleteClass({ request: req, classId: invalidId });
        assert.equal(r2.ok, false);
        assert.equal(r2.message, "Class ID is required.");
    }

    assert.equal(called, false);
});

test("deleteClass handles 404, 409 conflict, and 503 unavailable", async () => {
    const r404 = await deleteClass({
        request: async () => fail(404, { message: "Class not found" }),
        classId: "c-missing"
    });
    assert.equal(r404.ok, false);
    assert.equal(r404.status, 404);
    assert.equal(r404.message, "Class not found");

    const r409 = await deleteClass({
        request: async () => fail(409, { message: "Cannot delete class with existing sections or students." }),
        classId: "c-active"
    });
    assert.equal(r409.ok, false);
    assert.equal(r409.status, 409);
    assert.equal(r409.message, "Cannot delete class with existing sections or students.");

    const r503 = await deleteClass({
        request: async () => fail(503),
        classId: "c-trans"
    });
    assert.equal(r503.ok, false);
    assert.equal(r503.status, 503);
    assert.equal(r503.message, "The server is temporarily unavailable. Please try again later.");
});

test("updateClass passes authenticated: true in request options", async () => {
    const calls = [];
    await updateClass({
        request: async (path, options) => { calls.push(options); return ok({}); },
        classId: "c1",
        data: { name: "Class A" }
    });
    assert.equal(calls[0]?.authenticated, true);
});
