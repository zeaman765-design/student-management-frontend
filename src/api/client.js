import { performApiRequest } from "./requestCore.js";

const DEFAULT_DEVELOPMENT_API_BASE_URL = "http://localhost:3000";

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const apiBaseUrl = configuredApiBaseUrl ||
    (import.meta.env.DEV ? DEFAULT_DEVELOPMENT_API_BASE_URL : "");

if (!apiBaseUrl) {
    throw new Error("VITE_API_BASE_URL must be configured outside development");
}

const normalizedApiBaseUrl = apiBaseUrl.replace(/\/+$/, "");

if (!normalizedApiBaseUrl) {
    throw new Error("VITE_API_BASE_URL must be a valid API base URL");
}

const handleUnauthenticated = () => {
    localStorage.removeItem("token");
    if (window.location.pathname !== "/login") {
        window.location.replace("/login");
    }
};

export async function apiRequest(path, { method = "GET", body, authenticated = false } = {}) {
    return performApiRequest(
        path,
        { method, body, authenticated },
        normalizedApiBaseUrl,
        { onUnauthenticated: handleUnauthenticated }
    );
}
