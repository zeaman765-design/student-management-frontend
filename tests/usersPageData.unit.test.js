import assert from "node:assert/strict";
import test from "node:test";
import { loadUsersPageData } from "../src/pages/usersPageData.js";
import { LIST_LOAD_STATES, deriveListState } from "../src/pages/listLoadState.js";
import {
    PAGE_PERMISSIONS,
    PERMISSION_STATES,
    evaluateRouteAccess
} from "../src/auth/permissions.js";

const ok = (data) => ({ response: { ok: true, status: 200 }, data });
const fail = (status, data = {}) => ({ response: { ok: false, status }, data });

test("loadUsersPageData returns sanitized users on success", async () => {
    const rawUsers = [
        {
            _id: "user-1",
            name: "Alice Admin",
            email: "alice@example.test",
            role: "admin",
            password: "hashed-password",
            authorizationVersion: 2,
            disabledAt: null,
            __v: 0
        },
        {
            _id: "user-2",
            name: "Bob Student",
            email: "bob@example.test",
            role: "user"
        }
    ];

    const result = await loadUsersPageData({
        request: async (path) => {
            assert.equal(path, "/api/users/admin");
            return ok({ message: "Users retrieved successfully", users: rawUsers });
        }
    });

    assert.equal(result.usersValid, true);
    assert.equal(result.error, "");
    assert.equal(result.users.length, 2);

    // Verify sanitization: only public fields are exposed
    assert.deepEqual(result.users[0], {
        _id: "user-1",
        name: "Alice Admin",
        email: "alice@example.test",
        role: "admin"
    });
    assert.equal("password" in result.users[0], false);
    assert.equal("authorizationVersion" in result.users[0], false);
    assert.equal("disabledAt" in result.users[0], false);
    assert.equal("__v" in result.users[0], false);

    assert.deepEqual(result.users[1], {
        _id: "user-2",
        name: "Bob Student",
        email: "bob@example.test",
        role: "user"
    });
});

test("loadUsersPageData handles an empty users list cleanly", async () => {
    const result = await loadUsersPageData({
        request: async () => ok({ message: "Users retrieved successfully", users: [] })
    });

    assert.equal(result.usersValid, true);
    assert.deepEqual(result.users, []);
    assert.equal(result.error, "");

    const state = deriveListState({ loading: false, error: result.error, items: result.users });
    assert.equal(state, LIST_LOAD_STATES.EMPTY);
});

test("loadUsersPageData handles failed HTTP responses with backend message", async () => {
    const result = await loadUsersPageData({
        request: async () => fail(403, { message: "You do not have permission to view users." })
    });

    assert.equal(result.usersValid, false);
    assert.deepEqual(result.users, []);
    assert.equal(result.error, "You do not have permission to view users.");

    const state = deriveListState({ loading: false, error: result.error, items: result.users });
    assert.equal(state, LIST_LOAD_STATES.ERROR);
});

test("loadUsersPageData uses fallback error message when status is non-200 without message", async () => {
    const result = await loadUsersPageData({
        request: async () => fail(500, {})
    });

    assert.equal(result.usersValid, false);
    assert.deepEqual(result.users, []);
    assert.equal(result.error, "Failed to load users.");
});

test("loadUsersPageData captures network or request rejections", async () => {
    const result = await loadUsersPageData({
        request: async () => {
            throw new TypeError("Failed to fetch");
        }
    });

    assert.equal(result.usersValid, false);
    assert.deepEqual(result.users, []);
    assert.equal(result.error, "Could not connect to the server.");

    const state = deriveListState({ loading: false, error: result.error, items: result.users });
    assert.equal(state, LIST_LOAD_STATES.ERROR);
});

test("loadUsersPageData rejects malformed responses where users is not an array", async () => {
    for (const badData of [
        {},
        { users: null },
        { users: "not-an-array" },
        { users: { name: "Single User" } }
    ]) {
        const result = await loadUsersPageData({
            request: async () => ok(badData)
        });

        assert.equal(result.usersValid, false);
        assert.deepEqual(result.users, []);
        assert.equal(result.error, "The server returned an invalid users response.");

        const state = deriveListState({ loading: false, error: result.error, items: result.users });
        assert.equal(state, LIST_LOAD_STATES.ERROR);
    }
});

test("loadUsersPageData fails closed when request parameter is missing or invalid", async () => {
    for (const invalidRequest of [undefined, null, "not-a-func", 123]) {
        const result = await loadUsersPageData({ request: invalidRequest });
        assert.equal(result.usersValid, false);
        assert.deepEqual(result.users, []);
        assert.equal(result.error, "A valid request function is required.");
    }
});

test("deriveListState maps users page states correctly", () => {
    // In-flight request
    assert.equal(
        deriveListState({ loading: true, error: "", items: [] }),
        LIST_LOAD_STATES.LOADING
    );
    // Loading takes precedence over error
    assert.equal(
        deriveListState({ loading: true, error: "Old error", items: [] }),
        LIST_LOAD_STATES.LOADING
    );
    // Error state
    assert.equal(
        deriveListState({ loading: false, error: "Failed to load users.", items: [] }),
        LIST_LOAD_STATES.ERROR
    );
    // Empty state
    assert.equal(
        deriveListState({ loading: false, error: "", items: [] }),
        LIST_LOAD_STATES.EMPTY
    );
    // Ready / success state
    assert.equal(
        deriveListState({ loading: false, error: "", items: [{ _id: "1", name: "User 1" }] }),
        LIST_LOAD_STATES.READY
    );
});

test("users page route access control enforces PAGE_PERMISSIONS.users", () => {
    assert.equal(PAGE_PERMISSIONS.users, "users:read");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.CHECKING,
        permissions: ["users:read"],
        requiredPermission: PAGE_PERMISSIONS.users
    }), "checking");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.UNAUTHENTICATED,
        permissions: ["users:read"],
        requiredPermission: PAGE_PERMISSIONS.users
    }), "unauthenticated");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.UNAVAILABLE,
        permissions: ["users:read"],
        requiredPermission: PAGE_PERMISSIONS.users
    }), "unavailable");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any"],
        requiredPermission: PAGE_PERMISSIONS.users
    }), "denied");

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY,
        permissions: ["users:read"],
        requiredPermission: PAGE_PERMISSIONS.users
    }), "granted");
});
