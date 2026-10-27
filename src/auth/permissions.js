export const PERMISSION_STATES = Object.freeze({
    CHECKING: "CHECKING",
    READY: "READY",
    UNAUTHENTICATED: "UNAUTHENTICATED",
    UNAVAILABLE: "UNAVAILABLE"
});

// Canonical keys mirrored from backend/services/permissionMatrix.js.
// These are the only permission strings the frontend is allowed to check.
export const PAGE_PERMISSIONS = Object.freeze({
    students: "students:read:any",
    academicYears: "academic_years:read",
    classes: "classes:read",
    sections: "sections:read",
    users: "users:read"
});

export const CONTROL_PERMISSIONS = Object.freeze({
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

const PERMISSION_KEY_PATTERN = /^[a-z][a-z0-9_]*(?::[a-z0-9_-]+)+$/;
const MAX_PERMISSION_KEY_LENGTH = 100;
const READY_EMPTY = Object.freeze({ state: PERMISSION_STATES.READY, permissions: Object.freeze([]) });
const UNAUTHENTICATED_RESULT = Object.freeze({ state: PERMISSION_STATES.UNAUTHENTICATED, permissions: Object.freeze([]) });
const UNAVAILABLE_RESULT = Object.freeze({ state: PERMISSION_STATES.UNAVAILABLE, permissions: Object.freeze([]) });

export const isValidPermissionKey = (value) =>
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_PERMISSION_KEY_LENGTH &&
    PERMISSION_KEY_PATTERN.test(value);

export function normalizePermissions(value) {
    if (!Array.isArray(value)) return null;

    const keys = new Set();
    for (const item of value) {
        if (!isValidPermissionKey(item)) return null;
        keys.add(item);
    }

    return [...keys].sort();
}

export function parsePermissionsResponse({ response, data } = {}) {
    const status = response && typeof response.status === "number" ? response.status : 0;

    if (status === 401) return UNAUTHENTICATED_RESULT;
    if (status === 503) return UNAVAILABLE_RESULT;
    if (!response || response.ok !== true || status < 200 || status >= 300) return UNAVAILABLE_RESULT;

    const permissions = normalizePermissions(data?.permissions);
    if (!permissions) return UNAVAILABLE_RESULT;
    if (permissions.length === 0) return READY_EMPTY;

    return { state: PERMISSION_STATES.READY, permissions };
}

export function hasPermission(permissions, permissionKey) {
    return isValidPermissionKey(permissionKey) &&
        Array.isArray(permissions) &&
        permissions.includes(permissionKey);
}

export function evaluateRouteAccess({ state, permissions, requiredPermission } = {}) {
    if (state === PERMISSION_STATES.CHECKING) return "checking";
    if (state === PERMISSION_STATES.UNAUTHENTICATED) return "unauthenticated";
    if (state === PERMISSION_STATES.UNAVAILABLE) return "unavailable";
    if (state !== PERMISSION_STATES.READY) return "denied";

    return hasPermission(permissions, requiredPermission) ? "granted" : "denied";
}

// Returns true only for a READY result that grants the requested page key.
// Used by navigation/quick links so they stay hidden while checking,
// unauthenticated, or unavailable.
export function canAccessPage({ state, permissions, permission } = {}) {
    return state === PERMISSION_STATES.READY && hasPermission(permissions, permission);
}

// Canonical permission key specific to system-administrator access in the backend matrix.
export const SYSTEM_ADMIN_PERMISSION = "users:roles:manage";

export function deriveEffectiveAccessLabel({ state, permissions } = {}) {
    if (state === PERMISSION_STATES.CHECKING) {
        return "Checking access…";
    }
    if (state === PERMISSION_STATES.UNAVAILABLE) {
        return "Access unavailable";
    }
    if (state === PERMISSION_STATES.UNAUTHENTICATED) {
        return "Not authenticated";
    }
    if (state !== PERMISSION_STATES.READY) {
        return "Access unavailable";
    }

    if (hasPermission(permissions, SYSTEM_ADMIN_PERMISSION)) {
        return "Administrator";
    }

    if (Array.isArray(permissions) && permissions.length > 0) {
        return "Assigned permissions";
    }

    return "Standard access (no assigned permissions)";
}

// Neutral display label for layout header/footer. Only returns Administrator
// when permissions are verified READY and include the canonical system-admin key.
export function deriveLayoutUserRoleLabel({ state, permissions } = {}) {
    if (state === PERMISSION_STATES.READY && hasPermission(permissions, SYSTEM_ADMIN_PERMISSION)) {
        return "Administrator";
    }
    return "Member";
}

// A stored result is only valid for the exact token that produced it. While a
// different token is current, the caller must see CHECKING instead of the
// previous session's permissions.
export function selectPermissionResult({ token, result } = {}) {
    if (typeof token !== "string" || token.length === 0) {
        return UNAUTHENTICATED_RESULT;
    }

    if (result &&
        result.sourceToken === token &&
        result.state !== PERMISSION_STATES.CHECKING) {
        return {
            state: result.state,
            permissions: Array.isArray(result.permissions) ? result.permissions : []
        };
    }

    return { state: PERMISSION_STATES.CHECKING, permissions: [] };
}

// In-memory only. Entries are keyed by the exact token so a result can never
// be reused for a different login session.
export function createPermissionLoader({ request } = {}) {
    if (typeof request !== "function") {
        throw new TypeError("createPermissionLoader requires a request function");
    }

    const entries = new Map();

    const load = (token, { refresh = false } = {}) => {
        if (typeof token !== "string" || token.length === 0) {
            return Promise.resolve(UNAUTHENTICATED_RESULT);
        }

        if (!refresh && entries.has(token)) {
            return entries.get(token);
        }

        let promise;
        try {
            promise = Promise.resolve(request(token))
                .then((result) => parsePermissionsResponse(result))
                .catch(() => UNAVAILABLE_RESULT);
        } catch {
            promise = Promise.resolve(UNAVAILABLE_RESULT);
        }

        entries.set(token, promise);
        return promise;
    };

    const clear = (token) => {
        if (token === undefined) {
            entries.clear();
            return;
        }
        entries.delete(token);
    };

    return { load, clear };
}

// Shared login/logout/401 cache clearing so no permission state survives a
// session boundary. Storage is injected to keep this module dependency-free.
export function createPermissionSession({ clearCache, storage, tokenKey = "token" } = {}) {
    if (typeof clearCache !== "function" || !storage) {
        throw new TypeError("createPermissionSession requires clearCache and storage");
    }

    const clearToken = () => {
        clearCache();
        storage.removeItem(tokenKey);
    };

    return {
        completeLogin(token) {
            clearCache();
            storage.setItem(tokenKey, token);
        },
        logout() {
            clearToken();
        },
        handleUnauthenticated() {
            clearToken();
        }
    };
}
