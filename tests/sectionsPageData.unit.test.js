import assert from "node:assert/strict";
import test from "node:test";
import { loadSectionsPageData, deleteSection } from "../src/pages/sectionsPageData.js";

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