import assert from "node:assert/strict";
import test from "node:test";
import { loadSectionsPageData } from "../src/pages/sectionsPageData.js";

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
