import assert from "node:assert/strict";
import test from "node:test";
import { updateStudent } from "../src/pages/studentsPageData.js";
import {
    CONTROL_PERMISSIONS,
    PAGE_PERMISSIONS,
    PERMISSION_STATES,
    hasPermission,
    evaluateRouteAccess
} from "../src/auth/permissions.js";

const updateOk = (data) => ({ response: { ok: true, status: 200 }, data });
const updateFail = (status, data = {}) => ({ response: { ok: false, status }, data });

// ---------------------------------------------------------------------------
// updateStudent — Successful Updates & Contract Verification
// ---------------------------------------------------------------------------

test("updateStudent sends a PUT to the correct endpoint with authenticated: true and sanitized body", async () => {
    const calls = [];
    const updatedDocument = {
        _id: "stu-1",
        name: "Abebe Kebede",
        age: 21,
        department: "Computer Science",
        year: 3
    };

    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk(updatedDocument);
        },
        studentId: "stu-1",
        data: {
            name: "  Abebe Kebede  ",
            age: 21,
            department: "  Computer Science  ",
            year: 3
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/students/stu-1");
    assert.equal(calls[0].options?.method, "PUT");
    assert.equal(calls[0].options?.authenticated, true);
    assert.deepEqual(calls[0].options?.body, {
        name: "Abebe Kebede",
        age: 21,
        department: "Computer Science",
        year: 3
    });
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, updatedDocument);
    assert.equal(result.message, "Student updated successfully.");
});

test("updateStudent encodes the student ID in the URL and trims surrounding whitespace", async () => {
    const paths = [];
    await updateStudent({
        request: async (path) => {
            paths.push(path);
            return updateOk({});
        },
        studentId: "  student/123?query=val  ",
        data: { name: "Valid Name" }
    });

    assert.equal(paths.length, 1);
    assert.equal(paths[0], "/api/students/student%2F123%3Fquery%3Dval");
});

test("updateStudent uses the backend message verbatim on success when present", async () => {
    const result = await updateStudent({
        request: async () => updateOk({ message: "Student updated successfully!" }),
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Student updated successfully!");
});

test("updateStudent ignores immutable identity fields and sends only intended editable fields", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({});
        },
        studentId: "stu-1",
        data: {
            name: "Abebe",
            studentNumber: "ASTU/2026/001",
            linkedUser: "usr-999",
            identityVerifiedAt: "2026-10-28T00:00:00.000Z",
            identityVerifiedBy: "usr-admin",
            _id: "stu-malicious"
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        name: "Abebe"
    });
});

test("updateStudent supports updating individual allowed fields", async () => {
    const calls = [];
    const fieldsToTest = [
        { data: { name: "New Name" }, expectedBody: { name: "New Name" } },
        { data: { age: 25 }, expectedBody: { age: 25 } },
        { data: { department: "Electrical" }, expectedBody: { department: "Electrical" } },
        { data: { year: 4 }, expectedBody: { year: 4 } },
        { data: { class: "cls-1" }, expectedBody: { class: "cls-1" } },
        { data: { section: "sec-1" }, expectedBody: { section: "sec-1" } }
    ];

    for (const { data, expectedBody } of fieldsToTest) {
        calls.length = 0;
        const result = await updateStudent({
            request: async (path, options) => {
                calls.push({ path, options });
                return updateOk({});
            },
            studentId: "stu-1",
            data
        });

        assert.equal(result.ok, true);
        assert.deepEqual(calls[0].options?.body, expectedBody);
    }
});

test("updateStudent supports updating class and section with valid identifiers", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({ _id: "stu-1", class: "cls-100", section: "sec-200" });
        },
        studentId: "stu-1",
        data: {
            class: "cls-100",
            section: "sec-200"
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        class: "cls-100",
        section: "sec-200"
    });
});

test("updateStudent supports classId and sectionId property aliases", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({});
        },
        studentId: "stu-1",
        data: {
            classId: "cls-100",
            sectionId: "sec-200"
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        class: "cls-100",
        section: "sec-200"
    });
});

test("updateStudent supports assigning class while clearing section via section: null", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({});
        },
        studentId: "stu-1",
        data: {
            class: "cls-100",
            section: null
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        class: "cls-100",
        section: null
    });
});

test("updateStudent supports clearing both class and section via null", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({});
        },
        studentId: "stu-1",
        data: {
            class: null,
            section: null
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        class: null,
        section: null
    });
});

test("updateStudent supports clearing class when section is omitted", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({});
        },
        studentId: "stu-1",
        data: {
            class: null
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        class: null
    });
});

test("updateStudent trims surrounding whitespace from class and section identifiers", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({});
        },
        studentId: "stu-1",
        data: {
            class: "  cls-100  ",
            section: "  sec-200  "
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        class: "cls-100",
        section: "sec-200"
    });
});

test("updateStudent ignores immutable identity fields when updating class and section", async () => {
    const calls = [];
    const result = await updateStudent({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk({});
        },
        studentId: "stu-1",
        data: {
            class: "cls-1",
            section: "sec-1",
            studentNumber: "ASTU/2026/001",
            linkedUser: "usr-999",
            _id: "stu-malicious"
        }
    });

    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].options?.body, {
        class: "cls-1",
        section: "sec-1"
    });
});

// ---------------------------------------------------------------------------
// updateStudent — Client-Side Validation (Fails Closed Without Request)
// ---------------------------------------------------------------------------

test("updateStudent fails closed when request parameter is missing or invalid", async () => {
    for (const request of [null, undefined, "not-a-fn", 42, {}]) {
        const result = await updateStudent({
            request,
            studentId: "stu-1",
            data: { name: "Abebe" }
        });

        assert.equal(result.ok, false);
        assert.equal(result.message, "A valid request function is required.");
    }
});

test("updateStudent validates studentId and rejects invalid IDs without sending a request", async () => {
    for (const studentId of ["", "   ", null, undefined, 123, {}, []]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId,
            data: { name: "Abebe" }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Student ID is required.");
    }
});

test("updateStudent validates data parameter and rejects missing or non-object without sending a request", async () => {
    for (const data of [null, undefined, "string", 42]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Update data is required.");
    }
});

test("updateStudent validates name and rejects empty or whitespace-only name without sending a request", async () => {
    for (const name of ["", "   ", null, 123, true]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { name }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Student name is required.");
    }
});

test("updateStudent validates age and rejects non-integers and out-of-range values without sending a request", async () => {
    for (const age of [14, 101, 0, -5, 20.5, "20", null, {}, []]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { age }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Age must be an integer between 15 and 100.");
    }
});

test("updateStudent accepts valid boundary ages (15 and 100)", async () => {
    for (const age of [15, 100]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { age }
        });

        assert.equal(called, true);
        assert.equal(result.ok, true);
    }
});

test("updateStudent validates department and rejects empty or whitespace-only department without sending a request", async () => {
    for (const department of ["", "   ", null, 123, true]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { department }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Department is required.");
    }
});

test("updateStudent validates year and rejects non-integers and out-of-range values without sending a request", async () => {
    for (const year of [0, 7, -1, 1.5, "3", null, {}, []]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { year }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Year must be an integer between 1 and 6.");
    }
});

test("updateStudent accepts valid boundary study years (1 and 6)", async () => {
    for (const year of [1, 6]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { year }
        });

        assert.equal(called, true);
        assert.equal(result.ok, true);
    }
});

test("updateStudent rejects assigning a section when class is explicitly cleared (null)", async () => {
    let called = false;
    const result = await updateStudent({
        request: async () => { called = true; return updateOk({}); },
        studentId: "stu-1",
        data: {
            class: null,
            section: "sec-200"
        }
    });

    assert.equal(called, false);
    assert.equal(result.ok, false);
    assert.equal(result.message, "A student cannot be assigned to a section without an assigned class.");
});

test("updateStudent validates class and rejects invalid non-null or non-string values without sending a request", async () => {
    for (const invalidClass of ["", "   ", 123, true, {}, []]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { class: invalidClass }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Class ID must be a valid identifier or null.");
    }
});

test("updateStudent validates section and rejects invalid non-null or non-string values without sending a request", async () => {
    for (const invalidSection of ["", "   ", 123, true, {}, []]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data: { section: invalidSection }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Section ID must be a valid identifier or null.");
    }
});

test("updateStudent validates that at least one field to update is required without sending a request", async () => {
    for (const data of [{}, { studentNumber: "ASTU/001" }, { unknownField: "val" }]) {
        let called = false;
        const result = await updateStudent({
            request: async () => { called = true; return updateOk({}); },
            studentId: "stu-1",
            data
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "At least one field to update is required.");
    }
});

// ---------------------------------------------------------------------------
// updateStudent — Server Error Handling
// ---------------------------------------------------------------------------

test("updateStudent returns backend message on 400 validation error", async () => {
    const result = await updateStudent({
        request: async () => updateFail(400, { message: "Invalid student ID" }),
        studentId: "bad-id",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.equal(result.message, "Invalid student ID");
});

test("updateStudent returns backend message on 400 section/class mismatch", async () => {
    const mismatchMessage = "The selected section does not belong to the selected class";
    const result = await updateStudent({
        request: async () => updateFail(400, { message: mismatchMessage }),
        studentId: "stu-1",
        data: { class: "cls-100", section: "sec-999" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.equal(result.message, mismatchMessage);
});

test("updateStudent returns backend message on 403 access denied", async () => {
    const result = await updateStudent({
        request: async () => updateFail(403, { message: "Access denied" }),
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.equal(result.message, "Access denied");
});

test("updateStudent returns backend message on 404 not found", async () => {
    const result = await updateStudent({
        request: async () => updateFail(404, { message: "Student not found" }),
        studentId: "stu-missing",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
    assert.equal(result.message, "Student not found");
});

test("updateStudent returns backend message on 409 conflict", async () => {
    const conflictMessage = "Student update encountered a conflict. Please retry.";
    const result = await updateStudent({
        request: async () => updateFail(409, { message: conflictMessage }),
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(result.message, conflictMessage);
});

test("updateStudent handles 503 service unavailable with safe message", async () => {
    const result = await updateStudent({
        request: async () => updateFail(503, {
            message: "Updating a student safely requires MongoDB transaction support (a replica set)."
        }),
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.message, "Updating a student safely requires MongoDB transaction support (a replica set).");
});

test("updateStudent uses a fallback 503 message when backend provides none", async () => {
    const result = await updateStudent({
        request: async () => updateFail(503),
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.message, "The server is temporarily unavailable. Please try again later.");
});

test("updateStudent returns ok:false with status 500 on internal server error", async () => {
    const result = await updateStudent({
        request: async () => updateFail(500, { message: "Internal server error" }),
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.message, "Internal server error");
});

test("updateStudent uses fallback error message when server error has no message", async () => {
    const result = await updateStudent({
        request: async () => updateFail(500),
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.message, "Failed to update student.");
});

// ---------------------------------------------------------------------------
// updateStudent — Network and Malformed Response Handling
// ---------------------------------------------------------------------------

test("updateStudent handles network rejections safely", async () => {
    const result = await updateStudent({
        request: async () => { throw new TypeError("Failed to fetch"); },
        studentId: "stu-1",
        data: { name: "Abebe" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, undefined);
    assert.equal(result.message, "Could not connect to the server.");
});

test("updateStudent returns ok:false with connect message when result or response is null", async () => {
    for (const emptyResult of [null, undefined, {}, { response: null }]) {
        const result = await updateStudent({
            request: async () => emptyResult,
            studentId: "stu-1",
            data: { name: "Abebe" }
        });

        assert.equal(result.ok, false);
        assert.equal(result.message, "Could not connect to the server.");
    }
});

test("updateStudent never returns ok:true on any failure or uncertain response", async () => {
    const responses = [
        updateFail(400, { message: "Invalid ID" }),
        updateFail(403, { message: "Denied" }),
        updateFail(404, { message: "Missing" }),
        updateFail(409, { message: "Conflict" }),
        updateFail(500, { message: "Error" }),
        updateFail(503, { message: "Unavailable" }),
        null,
        undefined,
        {},
        { response: null }
    ];

    for (const r of responses) {
        const result = await updateStudent({
            request: async () => r,
            studentId: "stu-1",
            data: { name: "Abebe" }
        });
        assert.equal(result.ok, false);
    }
});

// ---------------------------------------------------------------------------
// Permission Gating — Canonical Matrix Verification
// ---------------------------------------------------------------------------

test("CONTROL_PERMISSIONS.updateStudent equals 'students:update'", () => {
    assert.equal(CONTROL_PERMISSIONS.updateStudent, "students:update");
});

test("hasPermission returns true only when students:update is present in a READY result", () => {
    const withUpdate = ["students:read:any", "students:update"];
    const withoutUpdate = ["students:read:any", "students:create"];

    assert.equal(hasPermission(withUpdate, CONTROL_PERMISSIONS.updateStudent), true);
    assert.equal(hasPermission(withoutUpdate, CONTROL_PERMISSIONS.updateStudent), false);
    assert.equal(hasPermission(undefined, CONTROL_PERMISSIONS.updateStudent), false);
    assert.equal(hasPermission([], CONTROL_PERMISSIONS.updateStudent), false);
});

test("student page route permission is separate from update control permission", () => {
    const readOnly = [PAGE_PERMISSIONS.students];
    assert.equal(hasPermission(readOnly, CONTROL_PERMISSIONS.updateStudent), false);
    assert.equal(hasPermission(readOnly, PAGE_PERMISSIONS.students), true);
});

test("evaluateRouteAccess denies student update to users without the update permission", () => {
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any"],
        requiredPermission: CONTROL_PERMISSIONS.updateStudent
    }), "denied");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any", "students:update"],
        requiredPermission: CONTROL_PERMISSIONS.updateStudent
    }), "granted");
});

test("hasPermission fails closed for checking, unavailable, and unauthenticated-like states", () => {
    for (const permissions of [[], undefined, null]) {
        assert.equal(
            hasPermission(permissions, CONTROL_PERMISSIONS.updateStudent),
            false,
            `Expected false for permissions: ${String(permissions)}`
        );
    }
});
