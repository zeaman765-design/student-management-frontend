import assert from "node:assert/strict";
import test from "node:test";
import { performApiRequest } from "../src/api/requestCore.js";

const makeResponse = (body, status = 200) => ({
    status,
    ok: status >= 200 && status < 300,
    text: async () => JSON.stringify(body)
});

const makeFetch = (response) => {
    let request;
    return {
        fetchImpl: async (url, options) => {
            request = { url, options };
            return response;
        },
        getRequest: () => request
    };
};

test("GET /api/auth/register parses disabled state with HTTP 403", async () => {
    const disabledResponse = makeResponse({
        enabled: false,
        message: "Account creation is unavailable. Please contact your ASTU administrator."
    }, 403);
    const { fetchImpl, getRequest } = makeFetch(disabledResponse);

    const result = await performApiRequest("/api/auth/register", { method: "GET" }, "https://api.example.test", {
        fetchImpl
    });

    assert.equal(result.response.status, 403);
    assert.equal(result.response.ok, false);
    assert.deepEqual(result.data, {
        enabled: false,
        message: "Account creation is unavailable. Please contact your ASTU administrator."
    });
    assert.equal(getRequest().options.method, "GET");
});

test("POST /api/auth/register handles 403 registration disabled rejection safely", async () => {
    const disabledResponse = makeResponse({
        message: "Account creation is unavailable. Please contact your ASTU administrator."
    }, 403);
    const { fetchImpl, getRequest } = makeFetch(disabledResponse);

    const result = await performApiRequest("/api/auth/register", {
        method: "POST",
        body: { name: "Test User", email: "test@astu.edu.et", password: "Password123" }
    }, "https://api.example.test", {
        fetchImpl
    });

    assert.equal(result.response.status, 403);
    assert.equal(result.response.ok, false);
    assert.deepEqual(result.data, {
        message: "Account creation is unavailable. Please contact your ASTU administrator."
    });
    assert.equal(getRequest().options.method, "POST");
});

test("POST /api/auth/register succeeds with 201 when registration is enabled", async () => {
    const successResponse = makeResponse({
        message: "User registered successfully",
        user: { id: "user-123", name: "Test User", email: "test@astu.edu.et", role: "user" }
    }, 201);
    const { fetchImpl } = makeFetch(successResponse);

    const result = await performApiRequest("/api/auth/register", {
        method: "POST",
        body: { name: "Test User", email: "test@astu.edu.et", password: "Password123" }
    }, "https://api.example.test", {
        fetchImpl
    });

    assert.equal(result.response.status, 201);
    assert.equal(result.response.ok, true);
    assert.equal(result.data.message, "User registered successfully");
    assert.equal(result.data.user.email, "test@astu.edu.et");
});

