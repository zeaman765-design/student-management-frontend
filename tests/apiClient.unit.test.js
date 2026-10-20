import assert from "node:assert/strict";
import test from "node:test";
import { performApiRequest } from "../src/api/requestCore.js";

const makeResponse = (body, status = 200) => ({
    status,
    ok: status >= 200 && status < 300,
    text: async () => body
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

for (const { method, path, body } of [
    { method: "POST", path: "/api/auth/login", body: { email: "student@example.test", password: "example-password" } },
    { method: "PUT", path: "/api/students/123", body: { name: "Updated Student" } },
    { method: "DELETE", path: "/api/students/123" }
]) {
    test(`${method} preserves its path and request body`, async () => {
        const response = makeResponse('{"message":"ok"}', method === "POST" ? 201 : 200);
        const fetch = makeFetch(response);

        const result = await performApiRequest(path, { method, body }, "https://api.example.test", {
            fetchImpl: fetch.fetchImpl,
            getToken: () => "unused-token"
        });

        const request = fetch.getRequest();
        assert.equal(request.url, `https://api.example.test${path}`);
        assert.equal(request.options.method, method);
        assert.equal(request.options.headers["Content-Type"], body === undefined ? undefined : "application/json");
        assert.equal(request.options.body, body === undefined ? undefined : JSON.stringify(body));
        assert.equal(result.response, response);
        assert.deepEqual(result.data, { message: "ok" });
    });
}

test("authenticated requests read the existing token key and attach a bearer header", async () => {
    const response = makeResponse('{"items":[]}');
    const fetch = makeFetch(response);
    const tokenReads = [];

    const result = await performApiRequest("/api/students", { authenticated: true }, "https://api.example.test", {
        fetchImpl: fetch.fetchImpl,
        getToken: () => {
            tokenReads.push("token");
            return "test-bearer-token";
        }
    });

    assert.deepEqual(tokenReads, ["token"]);
    assert.equal(fetch.getRequest().options.headers.Authorization, "Bearer test-bearer-token");
    assert.deepEqual(result.data, { items: [] });
});

test("unauthenticated requests do not read or send a bearer token", async () => {
    const fetch = makeFetch(makeResponse("{}"));
    let tokenRead = false;

    await performApiRequest("/api/auth/register", { method: "POST", body: { name: "New Student" } }, "https://api.example.test", {
        fetchImpl: fetch.fetchImpl,
        getToken: () => {
            tokenRead = true;
            return "must-not-be-used";
        }
    });

    assert.equal(tokenRead, false);
    assert.equal(Object.hasOwn(fetch.getRequest().options.headers, "Authorization"), false);
});

test("an empty or whitespace-only response body returns an empty object", async () => {
    for (const body of ["", " \r\n\t "]) {
        const result = await performApiRequest("/api/profile", {}, "https://api.example.test", {
            fetchImpl: makeFetch(makeResponse(body)).fetchImpl
        });
        assert.deepEqual(result.data, {});
    }
});

test("valid JSON is parsed while the original response is preserved", async () => {
    const response = makeResponse('{"user":{"id":"123"}}', 200);
    const result = await performApiRequest("/api/users/profile", {}, "https://api.example.test", {
        fetchImpl: makeFetch(response).fetchImpl
    });

    assert.equal(result.response, response);
    assert.deepEqual(result.data, { user: { id: "123" } });
});

test("invalid non-JSON output is replaced with a generic message", async () => {
    const html = "<html><body>internal server details</body></html>";
    const result = await performApiRequest("/api/students", {}, "https://api.example.test", {
        fetchImpl: makeFetch(makeResponse(html, 502)).fetchImpl
    });

    assert.deepEqual(result.data, { message: "The server returned an invalid response." });
    assert.equal(JSON.stringify(result.data).includes("internal server details"), false);
    assert.equal(result.response.status, 502);
});

test("HTTP error responses preserve their status and parsed response data", async () => {
    const response = makeResponse('{"message":"Access denied"}', 403);
    const result = await performApiRequest("/api/students", { authenticated: true }, "https://api.example.test", {
        fetchImpl: makeFetch(response).fetchImpl,
        getToken: () => "test-bearer-token"
    });

    assert.equal(result.response.status, 403);
    assert.deepEqual(result.data, { message: "Access denied" });
});

test("network failures continue to reject without fabricating an HTTP response", async () => {
    const networkError = new TypeError("network unavailable");

    await assert.rejects(
        performApiRequest("/api/students", {}, "https://api.example.test", {
            fetchImpl: async () => { throw networkError; }
        }),
        (error) => error === networkError
    );
});

test("an authenticated 401 invokes onUnauthenticated exactly once and returns the response", async () => {
    const response = makeResponse('{"message":"Invalid token"}', 401);
    let calls = 0;

    const result = await performApiRequest("/api/students", { authenticated: true }, "https://api.example.test", {
        fetchImpl: makeFetch(response).fetchImpl,
        getToken: () => "test-bearer-token",
        onUnauthenticated: () => { calls += 1; }
    });

    assert.equal(calls, 1);
    assert.equal(result.response, response);
    assert.deepEqual(result.data, { message: "Invalid token" });
});

test("an unauthenticated 401 does not invoke onUnauthenticated", async () => {
    const response = makeResponse('{"message":"Invalid email or password"}', 401);
    let calls = 0;

    const result = await performApiRequest("/api/auth/login", {
        method: "POST",
        body: { email: "student@example.test", password: "wrong-password" }
    }, "https://api.example.test", {
        fetchImpl: makeFetch(response).fetchImpl,
        onUnauthenticated: () => { calls += 1; }
    });

    assert.equal(calls, 0);
    assert.equal(result.response.status, 401);
    assert.deepEqual(result.data, { message: "Invalid email or password" });
});

test("authenticated 403 and 500 responses do not invoke onUnauthenticated", async () => {
    for (const status of [403, 500]) {
        const response = makeResponse('{"message":"request failed"}', status);
        let calls = 0;

        const result = await performApiRequest("/api/students", { authenticated: true }, "https://api.example.test", {
            fetchImpl: makeFetch(response).fetchImpl,
            getToken: () => "test-bearer-token",
            onUnauthenticated: () => { calls += 1; }
        });

        assert.equal(calls, 0, `status ${status} must not clear authentication`);
        assert.equal(result.response.status, status);
        assert.deepEqual(result.data, { message: "request failed" });
    }
});

test("a network rejection does not invoke onUnauthenticated", async () => {
    const networkError = new TypeError("network unavailable");
    let calls = 0;

    await assert.rejects(
        performApiRequest("/api/students", { authenticated: true }, "https://api.example.test", {
            fetchImpl: async () => { throw networkError; },
            getToken: () => "test-bearer-token",
            onUnauthenticated: () => { calls += 1; }
        }),
        (error) => error === networkError
    );

    assert.equal(calls, 0);
});

test("a throwing onUnauthenticated callback does not prevent the response from returning", async () => {
    const response = makeResponse('{"message":"Invalid token"}', 401);
    let calls = 0;

    const result = await performApiRequest("/api/users/profile", { authenticated: true }, "https://api.example.test", {
        fetchImpl: makeFetch(response).fetchImpl,
        getToken: () => "test-bearer-token",
        onUnauthenticated: () => {
            calls += 1;
            throw new Error("cleanup failed");
        }
    });

    assert.equal(calls, 1);
    assert.equal(result.response, response);
    assert.deepEqual(result.data, { message: "Invalid token" });
});
