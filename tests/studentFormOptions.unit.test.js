import assert from "node:assert/strict";
import test from "node:test";
import { loadStudentFormOptions } from "../src/pages/studentFormOptions.js";

const ok = (data) => ({ response: { ok: true }, data });
const denied = () => ({ response: { ok: false }, data: { message: "Access denied" } });

test("student form options load both lists when both read permissions are granted", async () => {
    const requested = [];
    const options = await loadStudentFormOptions({
        request: async (path) => {
            requested.push(path);
            return ok(path === "/api/classes" ? [{ _id: "class-1" }] : [{ _id: "section-1" }]);
        },
        canReadClasses: true,
        canReadSections: true
    });

    assert.deepEqual(requested.sort(), ["/api/classes", "/api/sections"]);
    assert.deepEqual(options, {
        classes: [{ _id: "class-1" }],
        sections: [{ _id: "section-1" }]
    });
});

test("a denied class dropdown request does not break the students page", async () => {
    const options = await loadStudentFormOptions({
        request: async (path) => (path === "/api/classes" ? denied() : ok([{ _id: "section-1" }])),
        canReadClasses: true,
        canReadSections: true
    });

    assert.deepEqual(options.classes, []);
    assert.deepEqual(options.sections, [{ _id: "section-1" }]);
});

test("a throwing section request is contained and permission-lacking requests are skipped", async () => {
    let calls = 0;
    const options = await loadStudentFormOptions({
        request: async (path) => {
            calls++;
            if (path === "/api/classes") throw new TypeError("network unavailable");
            return ok([{ _id: "section-1" }]);
        },
        canReadClasses: true,
        canReadSections: true
    });

    assert.equal(calls, 2);
    assert.deepEqual(options.classes, []);
    assert.deepEqual(options.sections, [{ _id: "section-1" }]);

    calls = 0;
    const skipped = await loadStudentFormOptions({
        request: async () => { calls++; return ok([]); },
        canReadClasses: false,
        canReadSections: false
    });

    assert.equal(calls, 0);
    assert.deepEqual(skipped, { classes: [], sections: [] });
});

test("malformed list payloads are treated as empty options", async () => {
    const options = await loadStudentFormOptions({
        request: async () => ({ response: { ok: true }, data: { message: "unexpected" } }),
        canReadClasses: true,
        canReadSections: true
    });

    assert.deepEqual(options, { classes: [], sections: [] });
});
