import assert from "node:assert/strict";
import test from "node:test";
import { loadSectionsPageData, createSection, deleteSection, updateSection } from "../src/pages/sectionsPageData.js";

const ok = (data) => ({ response: { ok: true, status: 200 }, data });
const denied = () => ({ response: { ok: false, status: 403 }, data: { message: "Access denied" } });

test("a denied classes request still loads sections", async () => {
    const data = await loadSectionsPageData({
        request: async (path) => (path === "/api/classes" ? denied() : ok([{ _id: "section-1" }])),
        canReadClasses: true
    });

    assert.deepEqual(data.sections, [{ _id: "section-1" }]);
    assert.deepEqual(data.classes, []);
    assert.equal(data.sectionsResult.response.ok, true);
});

test("a throwing classes request does not reject or hide sections", async () => {
    const data = await loadSectionsPageData({
        request: async (path) => {
            if (path === "/api/classes") throw new TypeError("network unavailable");
            return ok([{ _id: "section-1" }]);
        },
        canReadClasses: true
    });

    assert.deepEqual(data.sections, [{ _id: "section-1" }]);
    assert.deepEqual(data.classes, []);
});

test("classes are not requested when classes:read is absent", async () => {
    const requested = [];
    const data = await loadSectionsPageData({
        request: async (path) => {
            requested.push(path);
            return ok([{ _id: "section-1" }]);
        },
        canReadClasses: false
    });

    assert.deepEqual(requested, ["/api/sections"]);
    assert.deepEqual(data.sections, [{ _id: "section-1" }]);
    assert.deepEqual(data.classes, []);
});

test("a failed sections request remains a failure even if classes load", async () => {
    const data = await loadSectionsPageData({
        request: async (path) => (path === "/api/sections" ? denied() : ok([{ _id: "class-1" }])),
        canReadClasses: true
    });

    assert.deepEqual(data.sections, []);
    assert.equal(data.sectionsResult.response.ok, false);
    assert.deepEqual(data.classes, [{ _id: "class-1" }]);
});

test("a throwing sections request returns a null sections result for the page error state", async () => {
    const data = await loadSectionsPageData({
        request: async () => { throw new TypeError("network unavailable"); },
        canReadClasses: true
    });

    assert.equal(data.sectionsResult, null);
    assert.deepEqual(data.sections, []);
    assert.deepEqual(data.classes, []);
});

test("malformed sections payloads are treated as errors, not empty success", async () => {
    const data = await loadSectionsPageData({
        request: async () => ({ response: { ok: true, status: 200 }, data: { message: "unexpected" } }),
        canReadClasses: false
    });

    assert.deepEqual(data.sections, []);
    assert.equal(data.sectionsResult.response.ok, true);
    assert.equal(data.sectionsValid, false);
});

test("a successful empty sections response is a valid empty list", async () => {
    const data = await loadSectionsPageData({
        request: async () => ok([]),
        canReadClasses: false
    });

    assert.equal(data.sectionsValid, true);
    assert.deepEqual(data.sections, []);
});

test("a successful sections response with records is valid and populated", async () => {
    const data = await loadSectionsPageData({
        request: async () => ok([{ _id: "section-1" }]),
        canReadClasses: false
    });

    assert.equal(data.sectionsValid, true);
    assert.deepEqual(data.sections, [{ _id: "section-1" }]);
});

// ---------------------------------------------------------------------------
// deleteSection
// ---------------------------------------------------------------------------

const deleteOk = (status = 200) => ({
    response: { ok: true, status },
    data: { message: "Section deleted successfully" }
});

const deleteErr = (status, message) => ({
    response: { ok: false, status },
    data: { message }
});

test("deleteSection sends DELETE to /api/sections/<id>", async () => {
    let capturedPath;
    let capturedOptions;
    const result = await deleteSection({
        request: async (path, options) => {
            capturedPath = path;
            capturedOptions = options;
            return deleteOk();
        },
        sectionId: "abc123"
    });

    assert.equal(capturedPath, "/api/sections/abc123");
    assert.equal(capturedOptions.method, "DELETE");
    assert.equal(result.ok, true);
});

test("deleteSection encodes the section ID in the path", async () => {
    let capturedPath;
    await deleteSection({
        request: async (path) => { capturedPath = path; return deleteOk(); },
        sectionId: "abc/123"
    });

    assert.equal(capturedPath, "/api/sections/abc%2F123");
});

test("deleteSection trims whitespace from the ID", async () => {
    let capturedPath;
    await deleteSection({
        request: async (path) => { capturedPath = path; return deleteOk(); },
        sectionId: "  abc123  "
    });

    assert.equal(capturedPath, "/api/sections/abc123");
});

test("deleteSection returns ok:true with status and message on success", async () => {
    const result = await deleteSection({
        request: async () => deleteOk(200),
        sectionId: "abc123"
    });

    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.equal(result.message, "Section deleted successfully");
});

test("deleteSection uses fallback success message when data.message is absent", async () => {
    const result = await deleteSection({
        request: async () => ({ response: { ok: true, status: 200 }, data: {} }),
        sectionId: "abc123"
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Section deleted successfully.");
});

test("deleteSection returns ok:false without calling request when request is not a function", async () => {
    let called = false;
    const result = await deleteSection({
        request: "not-a-function",
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(called, false);
    assert.ok(result.message.length > 0);
});

test("deleteSection returns ok:false without calling request when sectionId is missing", async () => {
    let called = false;
    const result = await deleteSection({
        request: async () => { called = true; return deleteOk(); }
    });

    assert.equal(result.ok, false);
    assert.equal(called, false);
});

test("deleteSection returns ok:false without calling request when sectionId is empty string", async () => {
    let called = false;
    const result = await deleteSection({
        request: async () => { called = true; return deleteOk(); },
        sectionId: "   "
    });

    assert.equal(result.ok, false);
    assert.equal(called, false);
});

test("deleteSection returns ok:false with status 403 on access denied", async () => {
    const result = await deleteSection({
        request: async () => deleteErr(403, "Access denied"),
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.equal(result.message, "Access denied");
});

test("deleteSection returns ok:false with status 404 when section is not found", async () => {
    const result = await deleteSection({
        request: async () => deleteErr(404, "Section not found"),
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
    assert.equal(result.message, "Section not found");
});

test("deleteSection returns ok:false with status 409 and verbatim conflict message for assigned students", async () => {
    const conflictMessage = "Cannot delete this section because students are still assigned to it";
    const result = await deleteSection({
        request: async () => deleteErr(409, conflictMessage),
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(result.message, conflictMessage);
});

test("deleteSection returns ok:false with status 503 on service unavailable", async () => {
    const result = await deleteSection({
        request: async () => deleteErr(503, "Service temporarily unavailable"),
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.message, "Service temporarily unavailable");
});

test("deleteSection uses a fallback message when 503 response has no message", async () => {
    const result = await deleteSection({
        request: async () => ({ response: { ok: false, status: 503 }, data: {} }),
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.ok(result.message.length > 0);
});

test("deleteSection returns ok:false with status 500 on internal server error", async () => {
    const result = await deleteSection({
        request: async () => deleteErr(500, "Internal server error"),
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
});

test("deleteSection returns ok:false with connect message when request throws", async () => {
    const result = await deleteSection({
        request: async () => { throw new TypeError("network unavailable"); },
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.message, "Could not connect to the server.");
});

test("deleteSection returns ok:false with connect message when result is null", async () => {
    const result = await deleteSection({
        request: async () => null,
        sectionId: "abc123"
    });

    assert.equal(result.ok, false);
    assert.equal(result.message, "Could not connect to the server.");
});

test("CONTROL_PERMISSIONS.deleteSection equals 'sections:delete'", async () => {
    const { CONTROL_PERMISSIONS } = await import("../src/auth/permissions.js");
    assert.equal(CONTROL_PERMISSIONS.deleteSection, "sections:delete");
});

// ---------------------------------------------------------------------------
// updateSection
// ---------------------------------------------------------------------------

const updateOk = (data, status = 200) => ({
    response: { ok: true, status },
    data
});

const updateFail = (status, data = {}) => ({
    response: { ok: false, status },
    data
});

test("updateSection sends a PUT to the correct endpoint with the correct body and returns success", async () => {
    const calls = [];
    const updatedDocument = {
        _id: "sec-1",
        name: "Section B",
        class: {
            _id: "cls-1",
            name: "Grade 10"
        },
        capacity: 45
    };

    const result = await updateSection({
        request: async (path, options) => {
            calls.push({ path, options });
            return updateOk(updatedDocument);
        },
        sectionId: "sec-1",
        data: {
            name: "Section B",
            classId: "cls-1",
            capacity: 45
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/sections/sec-1");
    assert.equal(calls[0].options?.method, "PUT");
    assert.deepEqual(calls[0].options?.body, {
        name: "Section B",
        classId: "cls-1",
        capacity: 45
    });
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, updatedDocument);
    assert.equal(result.message, "Section updated successfully.");
});

test("updateSection encodes the section ID in the path and trims whitespace", async () => {
    let capturedPath;
    await updateSection({
        request: async (path) => {
            capturedPath = path;
            return updateOk({ _id: "sec/123" });
        },
        sectionId: "  sec/123  ",
        data: { name: "Section C" }
    });

    assert.equal(capturedPath, "/api/sections/sec%2F123");
});

test("updateSection uses the backend message verbatim on success when present", async () => {
    const result = await updateSection({
        request: async () => updateOk({
            _id: "sec-1",
            message: "Custom update confirmation"
        }),
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Custom update confirmation");
});

test("updateSection uses fallback success message when data.message is absent", async () => {
    const result = await updateSection({
        request: async () => updateOk({ _id: "sec-1", name: "Section B" }),
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, true);
    assert.equal(result.message, "Section updated successfully.");
});

test("updateSection returns backend message on 400 validation error", async () => {
    const result = await updateSection({
        request: async () => updateFail(400, { message: "Invalid section ID" }),
        sectionId: "bad-id",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.equal(result.message, "Invalid section ID");
});

test("updateSection returns backend message on 403 access denied", async () => {
    const result = await updateSection({
        request: async () => updateFail(403, { message: "Access denied" }),
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.equal(result.message, "Access denied");
});

test("updateSection returns backend message on 404 not found", async () => {
    const result = await updateSection({
        request: async () => updateFail(404, { message: "Section not found" }),
        sectionId: "sec-missing",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
    assert.equal(result.message, "Section not found");
});

test("updateSection returns backend message on 409 duplicate section name conflict", async () => {
    const result = await updateSection({
        request: async () => updateFail(409, {
            message: "A section with this name already exists in this class"
        }),
        sectionId: "sec-1",
        data: { name: "Section Duplicate" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(result.message, "A section with this name already exists in this class");
});

test("updateSection returns backend message on 409 assigned students reassignment conflict", async () => {
    const conflictMessage = "Cannot move section to another class because students are still assigned to it";
    const result = await updateSection({
        request: async () => updateFail(409, { message: conflictMessage }),
        sectionId: "sec-1",
        data: { classId: "cls-new" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(result.message, conflictMessage);
});

test("updateSection handles 503 service unavailable with safe message", async () => {
    const result = await updateSection({
        request: async () => updateFail(503, {
            message: "Updating a section safely requires MongoDB transaction support (a replica set)."
        }),
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.message, "Updating a section safely requires MongoDB transaction support (a replica set).");
});

test("updateSection uses a fallback 503 message when backend provides none", async () => {
    const result = await updateSection({
        request: async () => updateFail(503),
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.message, "The server is temporarily unavailable. Please try again later.");
});

test("updateSection returns ok:false with status 500 on internal server error", async () => {
    const result = await updateSection({
        request: async () => updateFail(500, { message: "Internal server error" }),
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.message, "Internal server error");
});

test("updateSection uses fallback error message when server error has no message", async () => {
    const result = await updateSection({
        request: async () => updateFail(500),
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.message, "Failed to update section.");
});

test("updateSection handles network rejections safely", async () => {
    const result = await updateSection({
        request: async () => { throw new TypeError("Failed to fetch"); },
        sectionId: "sec-1",
        data: { name: "Section B" }
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, undefined);
    assert.equal(result.message, "Could not connect to the server.");
});

test("updateSection returns ok:false with connect message when result or response is null", async () => {
    for (const emptyResult of [null, undefined, {}, { response: null }]) {
        const result = await updateSection({
            request: async () => emptyResult,
            sectionId: "sec-1",
            data: { name: "Section B" }
        });

        assert.equal(result.ok, false);
        assert.equal(result.message, "Could not connect to the server.");
    }
});

test("updateSection never returns ok:true on any failure or uncertain response", async () => {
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
        const result = await updateSection({
            request: async () => r,
            sectionId: "sec-1",
            data: { name: "Section B" }
        });
        assert.equal(result.ok, false);
    }
});

test("updateSection fails closed when request parameter is missing or invalid", async () => {
    for (const request of [null, undefined, "not-a-fn", 42, {}]) {
        const result = await updateSection({
            request,
            sectionId: "sec-1",
            data: { name: "Section B" }
        });

        assert.equal(result.ok, false);
        assert.equal(result.message, "A valid request function is required.");
    }
});

test("updateSection validates sectionId and rejects invalid IDs without sending a request", async () => {
    for (const sectionId of ["", "   ", null, undefined, 123, {}, []]) {
        let called = false;
        const result = await updateSection({
            request: async () => { called = true; return updateOk({}); },
            sectionId,
            data: { name: "Section B" }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Section ID is required.");
    }
});

test("updateSection validates data parameter and rejects missing or non-object without sending a request", async () => {
    for (const data of [null, undefined, "string", 42]) {
        let called = false;
        const result = await updateSection({
            request: async () => { called = true; return updateOk({}); },
            sectionId: "sec-1",
            data
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Update data is required.");
    }
});

test("updateSection validates name and rejects empty or whitespace-only name without sending a request", async () => {
    for (const name of ["", "   ", null, 123, true]) {
        let called = false;
        const result = await updateSection({
            request: async () => { called = true; return updateOk({}); },
            sectionId: "sec-1",
            data: { name }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Section name is required.");
    }
});

test("updateSection validates classId and rejects empty or whitespace-only classId without sending a request", async () => {
    for (const classId of ["", "   ", null, 123, true]) {
        let called = false;
        const result = await updateSection({
            request: async () => { called = true; return updateOk({}); },
            sectionId: "sec-1",
            data: { classId }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Class selection is required.");
    }
});

test("updateSection validates capacity and rejects non-integer or < 1 values without sending a request", async () => {
    for (const capacity of [0, -1, -40, 1.5, "40", null, {}, []]) {
        let called = false;
        const result = await updateSection({
            request: async () => { called = true; return updateOk({}); },
            sectionId: "sec-1",
            data: { capacity }
        });

        assert.equal(called, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "Capacity must be a positive integer.");
    }
});

test("updateSection validates that at least one field to update is required without sending a request", async () => {
    let called = false;
    const result = await updateSection({
        request: async () => { called = true; return updateOk({}); },
        sectionId: "sec-1",
        data: {}
    });

    assert.equal(called, false);
    assert.equal(result.ok, false);
    assert.equal(result.message, "At least one field to update is required.");
});

test("CONTROL_PERMISSIONS.updateSection equals 'sections:update'", async () => {
    const { CONTROL_PERMISSIONS } = await import("../src/auth/permissions.js");
    assert.equal(CONTROL_PERMISSIONS.updateSection, "sections:update");
});

// ---------------------------------------------------------------------------
// createSection — helper contract & authentication
// ---------------------------------------------------------------------------

test("createSection sends an authenticated POST to /api/sections with sanitized payload", async () => {
    const calls = [];
    const created = {
        _id: "sec-new",
        name: "Section A",
        classId: "class-1",
        capacity: 35
    };

    const result = await createSection({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok(created);
        },
        data: {
            name: "  Section A  ",
            classId: "  class-1  ",
            capacity: 35
        }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/sections");
    assert.equal(calls[0].options?.method, "POST");
    assert.equal(calls[0].options?.authenticated, true);
    assert.deepEqual(calls[0].options?.body, {
        name: "Section A",
        classId: "class-1",
        capacity: 35
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.data, created);
    assert.equal(result.message, "Section created successfully!");
});

test("createSection defaults capacity to 40 when omitted or empty", async () => {
    const calls = [];
    await createSection({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok({});
        },
        data: {
            name: "Section B",
            classId: "class-1"
        }
    });

    assert.equal(calls[0].options.body.capacity, 40);
});

test("createSection validates request, data, and required fields", async () => {
    let called = false;
    const req = async () => { called = true; return ok({}); };

    // Request missing/invalid
    const r1 = await createSection({ data: { name: "Sec", classId: "c1" } });
    assert.equal(r1.ok, false);
    assert.equal(r1.message, "A valid request function is required.");

    // Data missing/invalid
    const r2 = await createSection({ request: req });
    assert.equal(r2.ok, false);
    assert.equal(r2.message, "Section data is required.");

    // Name missing
    const r3 = await createSection({ request: req, data: { name: "  ", classId: "c1" } });
    assert.equal(r3.ok, false);
    assert.equal(r3.message, "Section name is required.");

    // Class missing
    const r4 = await createSection({ request: req, data: { name: "Sec", classId: "  " } });
    assert.equal(r4.ok, false);
    assert.equal(r4.message, "Class selection is required.");

    // Capacity invalid
    for (const invCap of [-1, 0, 1.5, "ten", NaN]) {
        const r5 = await createSection({ request: req, data: { name: "Sec", classId: "c1", capacity: invCap } });
        assert.equal(r5.ok, false);
        assert.equal(r5.message, "Capacity must be a positive integer.");
    }

    assert.equal(called, false);
});

test("createSection handles 409 duplicate, 503 unavailable, and network failure", async () => {
    // 409
    const r409 = await createSection({
        request: async () => ({ response: { ok: false, status: 409 }, data: { message: "Section duplicate" } }),
        data: { name: "Sec", classId: "c1" }
    });
    assert.equal(r409.ok, false);
    assert.equal(r409.status, 409);
    assert.equal(r409.message, "Section duplicate");

    // 503
    const r503 = await createSection({
        request: async () => ({ response: { ok: false, status: 503 } }),
        data: { name: "Sec", classId: "c1" }
    });
    assert.equal(r503.ok, false);
    assert.equal(r503.status, 503);
    assert.equal(r503.message, "The server is temporarily unavailable. Please try again later.");

    // Network error
    const rNet = await createSection({
        request: async () => { throw new Error("Offline"); },
        data: { name: "Sec", classId: "c1" }
    });
    assert.equal(rNet.ok, false);
    assert.equal(rNet.message, "Could not connect to the server.");
});

test("deleteSection, updateSection, and loadSectionsPageData pass authenticated: true", async () => {
    const calls = [];
    await deleteSection({
        request: async (path, options) => { calls.push(options); return ok({}); },
        sectionId: "sec-1"
    });
    assert.equal(calls[0]?.authenticated, true);

    await updateSection({
        request: async (path, options) => { calls.push(options); return ok({}); },
        sectionId: "sec-1",
        data: { name: "Updated" }
    });
    assert.equal(calls[1]?.authenticated, true);

    const loadCalls = [];
    await loadSectionsPageData({
        request: async (path, options) => { loadCalls.push({ path, options }); return ok([]); },
        canReadClasses: true
    });
    assert.equal(loadCalls.length, 2);
    assert.equal(loadCalls[0].options?.authenticated, true);
    assert.equal(loadCalls[1].options?.authenticated, true);
});
