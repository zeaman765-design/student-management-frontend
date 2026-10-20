import { apiRequest } from "../api/client";
import { createPermissionLoader, createPermissionSession } from "./permissions";

export const permissionLoader = createPermissionLoader({
    request: () => apiRequest("/api/auth/permissions", { authenticated: true })
});

export const permissionSession = createPermissionSession({
    clearCache: () => permissionLoader.clear(),
    storage: window.localStorage
});
