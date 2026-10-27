import assert from "node:assert/strict";
import test from "node:test";
import {
    CONTROL_PERMISSIONS,
    PAGE_PERMISSIONS,
    PERMISSION_STATES,
    SYSTEM_ADMIN_PERMISSION,
    canAccessPage,
    createPermissionLoader,
    createPermissionSession,
    deriveEffectiveAccessLabel,
    deriveLayoutUserRoleLabel,
    evaluateRouteAccess,
    hasPermission,
    isValidPermissionKey,
    normalizePermissions,
    parsePermissionsResponse,
    selectPermissionResult
} from "../src/auth/permissions.js";

const response = (status, body = {}) => ({
    status,
    ok: status >= 200 && status < 300,
    body
});

const result = (status, data) => ({ response: response(status), data });

test("canonical page and control keys match the approved backend matrix", () => {
    assert.deepEqual(PAGE_PERMISSIONS, {
        students: "students:read:any",
        academicYears: "academic_years:read",
        classes: "classes:read",
        sections: "sections:read",
        users: "users:read"
    });
    assert.deepEqual(CONTROL_PERMISSIONS, {
        createStudent: "students:create",
        updateStudent: "students:update",
        deleteStudent: "students:delete",
        createAcademicYear: "academic_years:create",
        updateAcademicYear: "academic_years:update",
        deleteAcademicYear: "academic_years:delete",
        createClass: "classes:create",
        updateClass: "classes:update",
        deleteClass: "classes:delete",
        createSection: "sections:create",
        updateSection: "sections:update",
        deleteSection: "sections:delete",
        deleteUser: "users:delete"
    });
});

test("permission response parsing deduplicates and sorts valid keys", () => {
    const parsed = parsePermissionsResponse(result(200, {
        permissions: ["students:read:any", "academic_years:read", "students:read:any"]
    }));

    assert.deepEqual(parsed, {
        state: PERMISSION_STATES.READY,
        permissions: ["academic_years:read", "students:read:any"]
    });
});

test("permission response parsing fails closed on malformed payloads", () => {
    for (const data of [
        undefined,
        {},
        { permissions: "students:read:any" },
        { permissions: ["students:read:any", "Not A Key"] },
        { permissions: [42] }
    ]) {
        assert.deepEqual(parsePermissionsResponse(result(200, data)), {
            state: PERMISSION_STATES.UNAVAILABLE,
            permissions: []
        });
    }
});

test("authentication and service failures map to the correct states", () => {
    assert.equal(parsePermissionsResponse(result(401, { message: "Invalid token" })).state,
        PERMISSION_STATES.UNAUTHENTICATED);
    assert.equal(parsePermissionsResponse(result(503, { message: "Authorization is unavailable" })).state,
        PERMISSION_STATES.UNAVAILABLE);
    assert.equal(parsePermissionsResponse(result(500, { message: "Internal server error" })).state,
        PERMISSION_STATES.UNAVAILABLE);
    assert.equal(parsePermissionsResponse().state, PERMISSION_STATES.UNAVAILABLE);
});

test("permission key validation rejects malformed and unknown shapes", () => {
    assert.equal(isValidPermissionKey("students:read:any"), true);
    assert.equal(isValidPermissionKey("files:upload:manage"), true);
    assert.equal(isValidPermissionKey(""), false);
    assert.equal(isValidPermissionKey("Students:read"), false);
    assert.equal(isValidPermissionKey("students"), false);
    assert.equal(isValidPermissionKey("students:"), false);
    assert.equal(isValidPermissionKey(null), false);
    assert.equal(normalizePermissions(["classes:read", "classes:read"]).length, 1);
    assert.equal(normalizePermissions(["classes:read", 3]), null);
});

test("permission checks and route-access decisions fail closed", () => {
    const permissions = ["students:read:any", "classes:read"];

    assert.equal(hasPermission(permissions, "students:read:any"), true);
    assert.equal(hasPermission(permissions, "classes:create"), false);
    assert.equal(hasPermission(undefined, "classes:read"), false);
    assert.equal(hasPermission(permissions, "invalid"), false);

    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.CHECKING, permissions, requiredPermission: "classes:read"
    }), "checking");
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.UNAUTHENTICATED, permissions, requiredPermission: "classes:read"
    }), "unauthenticated");
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.UNAVAILABLE, permissions, requiredPermission: "classes:read"
    }), "unavailable");
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY, permissions, requiredPermission: "classes:read"
    }), "granted");
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY, permissions, requiredPermission: "classes:create"
    }), "denied");
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY, permissions, requiredPermission: undefined
    }), "denied");
    assert.equal(evaluateRouteAccess({
        state: PERMISSION_STATES.READY, permissions, requiredPermission: "invented:key"
    }), "denied");
});

test("the loader never requests without a token and deduplicates in-flight calls", async () => {
    let calls = 0;
    let release;
    const loader = createPermissionLoader({
        request: () => {
            calls++;
            return new Promise((resolve) => { release = resolve; });
        }
    });

    const noToken = await loader.load("");
    assert.deepEqual(noToken, { state: PERMISSION_STATES.UNAUTHENTICATED, permissions: [] });
    assert.equal(calls, 0);

    const first = loader.load("token-a");
    const second = loader.load("token-a");
    assert.equal(calls, 1, "concurrent requests for one token share a single call");

    release(result(200, { permissions: ["classes:read"] }));
    const [firstResult, secondResult] = await Promise.all([first, second]);
    assert.deepEqual(firstResult, { state: PERMISSION_STATES.READY, permissions: ["classes:read"] });
    assert.equal(secondResult, firstResult);
});

test("cached results are token-specific, bypassed on refresh, and cleared per token or entirely", async () => {
    let calls = 0;
    const loader = createPermissionLoader({
        request: async (token) => {
            calls++;
            return result(200, { permissions: token === "token-a" ? ["classes:read"] : ["sections:read"] });
        }
    });

    const first = await loader.load("token-a");
    assert.deepEqual(first.permissions, ["classes:read"]);
    await loader.load("token-a");
    assert.equal(calls, 1, "a cached token does not refetch");

    const other = await loader.load("token-b");
    assert.deepEqual(other.permissions, ["sections:read"], "a second token gets its own result");
    assert.equal(calls, 2);

    const refreshed = await loader.load("token-a", { refresh: true });
    assert.deepEqual(refreshed.permissions, ["classes:read"]);
    assert.equal(calls, 3, "refresh bypasses the cached result");

    loader.clear("token-a");
    await loader.load("token-a");
    assert.equal(calls, 4, "clearing one token forces a refetch");

    loader.clear();
    await loader.load("token-b");
    assert.equal(calls, 5, "clearing all sessions forces a refetch");
});

test("network and parsing failures resolve to UNAVAILABLE instead of rejecting", async () => {
    const loader = createPermissionLoader({
        request: async () => { throw new TypeError("network unavailable"); }
    });

    assert.deepEqual(await loader.load("token-a"), {
        state: PERMISSION_STATES.UNAVAILABLE,
        permissions: []
    });

    const invalidLoader = createPermissionLoader({
        request: async () => result(200, { permissions: "not-an-array" })
    });
    assert.equal((await invalidLoader.load("token-b")).state, PERMISSION_STATES.UNAVAILABLE);
});

test("login, logout, and authentication failure clear the shared permission cache", () => {
    const storage = new Map();
    let cleared = 0;
    const session = createPermissionSession({
        clearCache: () => { cleared++; storage.clear(); },
        storage: {
            setItem: (key, value) => storage.set(key, value),
            removeItem: (key) => storage.delete(key)
        }
    });

    storage.set("token", "old-token");
    session.completeLogin("new-token");
    assert.equal(cleared, 1);
    assert.equal(storage.get("token"), "new-token");

    session.logout();
    assert.equal(cleared, 2);
    assert.equal(storage.has("token"), false);

    storage.set("token", "stale-token");
    session.handleUnauthenticated();
    assert.equal(cleared, 3);
    assert.equal(storage.has("token"), false);
});


test("permission results are bound to the token that produced them", () => {
    const resultA = {
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any"],
        sourceToken: "token-a"
    };

    const current = selectPermissionResult({ token: "token-a", result: resultA });
    assert.deepEqual(current, {
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any"]
    });

    const otherSession = selectPermissionResult({ token: "token-b", result: resultA });
    assert.deepEqual(otherSession, { state: PERMISSION_STATES.CHECKING, permissions: [] });
    assert.equal(evaluateRouteAccess({
        ...otherSession,
        requiredPermission: PAGE_PERMISSIONS.students
    }), "checking", "token A permissions must not grant access while token B is current");

    assert.equal(selectPermissionResult({ token: null, result: resultA }).state,
        PERMISSION_STATES.UNAUTHENTICATED);
});

test("unavailable and unauthenticated results are also token-bound", () => {
    const unavailableA = { state: PERMISSION_STATES.UNAVAILABLE, permissions: [], sourceToken: "token-a" };
    assert.equal(selectPermissionResult({ token: "token-a", result: unavailableA }).state,
        PERMISSION_STATES.UNAVAILABLE);
    assert.equal(selectPermissionResult({ token: "token-b", result: unavailableA }).state,
        PERMISSION_STATES.CHECKING);

    const unauthenticatedA = { state: PERMISSION_STATES.UNAUTHENTICATED, permissions: [], sourceToken: "token-a" };
    assert.equal(selectPermissionResult({ token: "token-a", result: unauthenticatedA }).state,
        PERMISSION_STATES.UNAUTHENTICATED);
    assert.equal(selectPermissionResult({ token: "token-b", result: unauthenticatedA }).state,
        PERMISSION_STATES.CHECKING);
});

test("the dashboard quick link requires READY students:read:any", () => {
    const permission = PAGE_PERMISSIONS.students;

    assert.equal(canAccessPage({
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any"],
        permission
    }), true);

    for (const state of [
        PERMISSION_STATES.CHECKING,
        PERMISSION_STATES.UNAUTHENTICATED,
        PERMISSION_STATES.UNAVAILABLE
    ]) {
        assert.equal(canAccessPage({
            state,
            permissions: ["students:read:any"],
            permission
        }), false);
    }

    assert.equal(canAccessPage({
        state: PERMISSION_STATES.READY,
        permissions: ["classes:read"],
        permission
    }), false);
});

test("deriveEffectiveAccessLabel correctly identifies access states and administrator privileges", () => {
    assert.equal(deriveEffectiveAccessLabel({ state: PERMISSION_STATES.CHECKING }), "Checking access…");
    assert.equal(deriveEffectiveAccessLabel({ state: PERMISSION_STATES.UNAVAILABLE }), "Access unavailable");
    assert.equal(deriveEffectiveAccessLabel({ state: PERMISSION_STATES.UNAUTHENTICATED }), "Not authenticated");
    assert.equal(deriveEffectiveAccessLabel({ state: "UNKNOWN" }), "Access unavailable");
    assert.equal(deriveEffectiveAccessLabel(), "Access unavailable");

    // System admin permission present grants Administrator label
    assert.equal(deriveEffectiveAccessLabel({
        state: PERMISSION_STATES.READY,
        permissions: [SYSTEM_ADMIN_PERMISSION]
    }), "Administrator");

    assert.equal(deriveEffectiveAccessLabel({
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any", SYSTEM_ADMIN_PERMISSION]
    }), "Administrator");

    // Non-empty permissions without system admin permission must never be labeled Administrator
    assert.equal(deriveEffectiveAccessLabel({
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any"]
    }), "Assigned permissions");

    assert.equal(deriveEffectiveAccessLabel({
        state: PERMISSION_STATES.READY,
        permissions: ["classes:read", "sections:read"]
    }), "Assigned permissions");

    // Empty permissions resolved
    assert.equal(deriveEffectiveAccessLabel({
        state: PERMISSION_STATES.READY,
        permissions: []
    }), "Standard access (no assigned permissions)");
});

test("deriveLayoutUserRoleLabel displays Administrator only when permissions are verified with SYSTEM_ADMIN_PERMISSION", () => {
    // Verified admin
    assert.equal(deriveLayoutUserRoleLabel({
        state: PERMISSION_STATES.READY,
        permissions: [SYSTEM_ADMIN_PERMISSION]
    }), "Administrator");

    assert.equal(deriveLayoutUserRoleLabel({
        state: PERMISSION_STATES.READY,
        permissions: ["students:read:any", SYSTEM_ADMIN_PERMISSION]
    }), "Administrator");

    // Verified non-admin with other control permissions must still be Member
    assert.equal(deriveLayoutUserRoleLabel({
        state: PERMISSION_STATES.READY,
        permissions: [
            CONTROL_PERMISSIONS.createStudent,
            CONTROL_PERMISSIONS.updateStudent,
            CONTROL_PERMISSIONS.deleteStudent,
            CONTROL_PERMISSIONS.createAcademicYear,
            CONTROL_PERMISSIONS.createClass,
            CONTROL_PERMISSIONS.deleteClass,
            CONTROL_PERMISSIONS.createSection
        ]
    }), "Member");

    // Verified empty permissions
    assert.equal(deriveLayoutUserRoleLabel({
        state: PERMISSION_STATES.READY,
        permissions: []
    }), "Member");

    // Unverified / checking / unavailable / unauthenticated states must return neutral Member rather than guessing
    assert.equal(deriveLayoutUserRoleLabel({
        state: PERMISSION_STATES.CHECKING,
        permissions: [SYSTEM_ADMIN_PERMISSION]
    }), "Member");

    assert.equal(deriveLayoutUserRoleLabel({
        state: PERMISSION_STATES.UNAVAILABLE,
        permissions: [SYSTEM_ADMIN_PERMISSION]
    }), "Member");

    assert.equal(deriveLayoutUserRoleLabel({
        state: PERMISSION_STATES.UNAUTHENTICATED,
        permissions: [SYSTEM_ADMIN_PERMISSION]
    }), "Member");

    assert.equal(deriveLayoutUserRoleLabel(), "Member");
});

test("canAccessPage keeps navigation links hidden during checking, unauthenticated, and unavailable states", () => {
    for (const permission of [PAGE_PERMISSIONS.students, PAGE_PERMISSIONS.users]) {
        for (const state of [
            PERMISSION_STATES.CHECKING,
            PERMISSION_STATES.UNAUTHENTICATED,
            PERMISSION_STATES.UNAVAILABLE
        ]) {
            assert.equal(canAccessPage({
                state,
                permissions: [permission],
                permission
            }), false);
        }

        assert.equal(canAccessPage({
            state: PERMISSION_STATES.READY,
            permissions: [permission],
            permission
        }), true);

        assert.equal(canAccessPage({
            state: PERMISSION_STATES.READY,
            permissions: ["other:permission"],
            permission
        }), false);
    }
});
