/**
 * Data helpers for the Academic Years page.
 *
 * Each helper accepts an injected `request` function so it can be tested
 * without a real API client.  The `request` signature matches `apiRequest`:
 *   request(path, { method, authenticated, body }) => Promise<{ response, data }>
 */

/**
 * Delete a single academic year by ID.
 *
 * Returns:
 *   { ok: true,  status, message }         — server confirmed deletion
 *   { ok: false, status?, message }         — validation error, server error, or network failure
 *
 * The caller is responsible for removing the row from local state only when
 * `ok === true`.  All failure cases retain the row.
 */
export async function deleteAcademicYear({ request, yearId } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!yearId || typeof yearId !== "string" || !yearId.trim()) {
        return {
            ok: false,
            message: "Academic year ID is required."
        };
    }

    const trimmedId = yearId.trim();

    let result;
    try {
        result = await request(`/api/academic-years/${encodeURIComponent(trimmedId)}`, {
            method: "DELETE"
        });
    } catch {
        return {
            ok: false,
            message: "Could not connect to the server."
        };
    }

    if (!result || !result.response) {
        return {
            ok: false,
            message: "Could not connect to the server."
        };
    }

    if (!result.response.ok) {
        const message = result.data?.message;
        if (result.response.status === 503) {
            return {
                ok: false,
                status: 503,
                message: message || "The server is temporarily unavailable. Please try again later."
            };
        }
        return {
            ok: false,
            status: result.response.status,
            message: message || "Failed to delete academic year."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        message: result.data?.message || "Academic year deleted successfully."
    };
}
