import assert from "node:assert/strict";
import test from "node:test";
import { deleteUserAccount, loadUsersPageData } from "../src/pages/usersPageData.js";
import { LIST_LOAD_STATES, deriveListState } from "../src/pages/listLoadState.js";
import {
    CONTROL_PERMISSIONS,
    PAGE_PERMISSIONS,
    PERMISSION_STATES,
    evaluateRouteAccess
} from "../src/auth/permissions.js";

const ok = (data) => ({ response: { ok: true, status: 200 }, data });
const fail = (status, data = {}) => ({ response: { ok: false, status }, data });

test("loadUsersPageData returns sanitized users on success and resolves currentUserId", async () => {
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
            if (path === "/api/users/admin") {
                return ok({ message: "Users retrieved successfully", users: rawUsers });
            }
            if (path === "/api/users/profile") {
                return ok({ user: { _id: "user-1", name: "Alice Admin", email: "alice@example.test" } });
            }
            throw new Error(`Unexpected path: ${path}`);
        }
    });

    assert.equal(result.usersValid, true);
    assert.equal(result.error, "");
    assert.equal(result.users.length, 2);
    assert.equal(result.currentUserId, "user-1");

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
        request: async (path) => {
            if (path === "/api/users/admin") {
                return ok({ message: "Users retrieved successfully", users: [] });
            }
            return ok({ user: { _id: "user-99" } });
        }
    });

    assert.equal(result.usersValid, true);
    assert.deepEqual(result.users, []);
    assert.equal(result.currentUserId, "user-99");
    assert.equal(result.error, "");

    const state = deriveListState({ loading: false, error: result.error, items: result.users });
    assert.equal(state, LIST_LOAD_STATES.EMPTY);
});

test("loadUsersPageData fails safely to null currentUserId when profile request fails", async () => {
    const result = await loadUsersPageData({
        request: async (path) => {
            if (path === "/api/users/admin") {
                return ok({ users: [{ _id: "u1", name: "User 1" }] });
            }
            if (path === "/api/users/profile") {
                return fail(500, { message: "Profile unavailable" });
            }
            throw new Error(`Unexpected path: ${path}`);
        }
    });

    assert.equal(result.usersValid, true);
    assert.equal(result.currentUserId, null);
    assert.equal(result.users.length, 1);
});

test("loadUsersPageData handles failed HTTP responses with backend message", async () => {
    const result = await loadUsersPageData({
        request: async (path) => {
            if (path === "/api/users/admin") {
                return fail(403, { message: "You do not have permission to view users." });
            }
            return ok({ user: { _id: "user-1" } });
        }
    });

    assert.equal(result.usersValid, false);
    assert.deepEqual(result.users, []);
    assert.equal(result.error, "You do not have permission to view users.");

    const state = deriveListState({ loading: false, error: result.error, items: result.users });
    assert.equal(state, LIST_LOAD_STATES.ERROR);
});

test("loadUsersPageData uses fallback error message when status is non-200 without message", async () => {
    const result = await loadUsersPageData({
        request: async (path) => {
            if (path === "/api/users/admin") {
                return fail(500, {});
            }
            return ok({ user: { _id: "user-1" } });
        }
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
            request: async (path) => {
                if (path === "/api/users/admin") return ok(badData);
                return ok({ user: { _id: "user-1" } });
            }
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
        assert.equal(result.currentUserId, null);
        assert.equal(result.error, "A valid request function is required.");
    }
});

test("deleteUserAccount sends an authenticated DELETE request and returns success on 200", async () => {
    const calls = [];
    const result = await deleteUserAccount({
        request: async (path, options) => {
            calls.push({ path, options });
            return ok({ message: "User deleted successfully" });
        },
        userId: "target-user-123"
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/users/target-user-123");
    assert.equal(calls[0].options?.method, "DELETE");
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.equal(result.message, "User deleted successfully");
});

test("deleteUserAccount returns backend message on 403 self-deletion refusal", async () => {
    const result = await deleteUserAccount({
        request: async () => fail(403, { message: "You cannot delete your own account" }),
        userId: "admin-self"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.equal(result.message, "You cannot delete your own account");
});

test("deleteUserAccount returns backend message on 404 user not found", async () => {
    const result = await deleteUserAccount({
        request: async () => fail(404, { message: "User not found" }),
        userId: "user-ghost"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 404);
    assert.equal(result.message, "User not found");
});

test("deleteUserAccount returns backend message on 409 last administrator conflict", async () => {
    const result = await deleteUserAccount({
        request: async () => fail(409, { message: "Cannot delete the last active system administrator" }),
        userId: "admin-last"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(result.message, "Cannot delete the last active system administrator");
});

test("deleteUserAccount returns backend message on 409 concurrent conflict", async () => {
    const result = await deleteUserAccount({
        request: async () => fail(409, { message: "The administrator state changed. Retry the request." }),
        userId: "admin-conflict"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.equal(result.message, "The administrator state changed. Retry the request.");
});

test("deleteUserAccount handles 503 uncertain transaction outcome safely", async () => {
    const result = await deleteUserAccount({
        request: async () => fail(503, {
            message: "The operation outcome could not be confirmed. Check the record before retrying."
        }),
        userId: "user-uncertain"
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.message, "The operation outcome could not be confirmed. Check the record before retrying.");
});

test("deleteUserAccount handles network rejections safely", async () => {
    const result = await deleteUserAccount({
        request: async () => {
            throw new TypeError("Failed to fetch");
        },
        userId: "user-offline"
    });

    assert.equal(result.ok, false);
    assert.equal(result.message, "Could not connect to the server.");
});

test("deleteUserAccount validates userId and rejects invalid IDs without sending request", async () => {
    let sent = false;
    for (const badId of ["", "   ", null, undefined, 123, {}]) {
        const result = await deleteUserAccount({
            request: async () => {
                sent = true;
                return ok({});
            },
            userId: badId
        });

        assert.equal(sent, false);
        assert.equal(result.ok, false);
        assert.equal(result.message, "User ID is required.");
    }
});

test("deleteUserAccount fails closed when request parameter is missing or invalid", async () => {
    for (const badRequest of [null, undefined, "not-a-func", 123]) {
        const result = await deleteUserAccount({ request: badRequest, userId: "user-1" });
        assert.equal(result.ok, false);
        assert.equal(result.message, "A valid request function is required.");
    }
});

test("deleteUserAccount never returns ok true on failed or uncertain responses", async () => {
    for (const errorResponse of [
        fail(400, { message: "User ID is required" }),
        fail(401, { message: "Authentication required" }),
        fail(403, { message: "You cannot delete your own account" }),
        fail(404, { message: "User not found" }),
        fail(409, { message: "Cannot delete the last active system administrator" }),
        fail(500, { message: "Failed to delete user" }),
        fail(503, { message: "The operation outcome could not be confirmed. Check the record before retrying." })
    ]) {
        const result = await deleteUserAccount({
            request: async () => errorResponse,
            userId: "user-test"
        });

        assert.equal(result.ok, false);
        assert.equal(typeof result.message, "string");
        assert.ok(result.message.length > 0);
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

test("users page route and control permissions enforce canonical keys", () => {
    assert.equal(PAGE_PERMISSIONS.users, "users:read");
    assert.equal(CONTROL_PERMISSIONS.deleteUser, "users:delete");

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

test("loadUsersPageData and deleteUserAccount pass authenticated: true in request options", async () => {
    const loadCalls = [];
    await loadUsersPageData({
        request: async (path, options) => {
            loadCalls.push({ path, options });
            if (path === "/api/users/admin") {
                return { response: { ok: true, status: 200 }, data: { users: [] } };
            }
            return { response: { ok: true, status: 200 }, data: { user: { _id: "u1" } } };
        }
    });

    assert.equal(loadCalls.length, 2);
    assert.equal(loadCalls[0].options?.authenticated, true);
    assert.equal(loadCalls[1].options?.authenticated, true);

    const deleteCalls = [];
    await deleteUserAccount({
        request: async (path, options) => {
            deleteCalls.push({ path, options });
            return { response: { ok: true, status: 200 }, data: { message: "User deleted" } };
        },
        userId: "u2"
    });

    assert.equal(deleteCalls.length, 1);
    assert.equal(deleteCalls[0].options?.authenticated, true);
});
