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
            method: "DELETE",
            authenticated: true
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

/**
 * Create a new academic year.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   data: { name, startDate, endDate, isCurrent }
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed creation
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function createAcademicYear({ request, data } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!data || typeof data !== "object") {
        return {
            ok: false,
            message: "Academic year data is required."
        };
    }

    const { name, startDate, endDate, isCurrent } = data;

    if (!name || typeof name !== "string" || !name.trim()) {
        return {
            ok: false,
            message: "Academic year name is required."
        };
    }

    if (!startDate || typeof startDate !== "string" || !startDate.trim()) {
        return {
            ok: false,
            message: "Start date is required."
        };
    }

    if (!endDate || typeof endDate !== "string" || !endDate.trim()) {
        return {
            ok: false,
            message: "End date is required."
        };
    }

    if (startDate >= endDate) {
        return {
            ok: false,
            message: "End date must be after start date."
        };
    }

    if (isCurrent !== undefined && typeof isCurrent !== "boolean") {
        return {
            ok: false,
            message: "isCurrent must be true or false."
        };
    }

    const body = {
        name: name.trim(),
        startDate: startDate.trim(),
        endDate: endDate.trim(),
        isCurrent: Boolean(isCurrent)
    };

    let result;
    try {
        result = await request("/api/academic-years", {
            method: "POST",
            authenticated: true,
            body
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
        if (result.response.status === 409) {
            return {
                ok: false,
                status: 409,
                message: message || "An academic year with this name already exists."
            };
        }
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
            message: message || "Failed to create academic year."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: typeof result.data?.message === "string" ? result.data.message : "Academic year created successfully."
    };
}

/**
 * Update an existing academic year by ID.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   yearId: ID of the academic year to update
 *   data: { name, startDate, endDate, isCurrent }
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed update
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function updateAcademicYear({ request, yearId, data } = {}) {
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

    if (!data || typeof data !== "object") {
        return {
            ok: false,
            message: "Update data is required."
        };
    }

    const { name, startDate, endDate, isCurrent } = data;

    if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
            return {
                ok: false,
                message: "Academic year name is required."
            };
        }
    }

    if (startDate !== undefined && endDate !== undefined) {
        if (startDate >= endDate) {
            return {
                ok: false,
                message: "End date must be after start date."
            };
        }
    }

    if (isCurrent !== undefined && typeof isCurrent !== "boolean") {
        return {
            ok: false,
            message: "isCurrent must be true or false."
        };
    }

    const body = {};
    if (name !== undefined) body.name = name.trim();
    if (startDate !== undefined) body.startDate = startDate;
    if (endDate !== undefined) body.endDate = endDate;
    if (isCurrent !== undefined) body.isCurrent = isCurrent;

    if (Object.keys(body).length === 0) {
        return {
            ok: false,
            message: "At least one field to update is required."
        };
    }

    const trimmedId = yearId.trim();

    let result;
    try {
        result = await request(`/api/academic-years/${encodeURIComponent(trimmedId)}`, {
            method: "PUT",
            authenticated: true,
            body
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
            message: message || "Failed to update academic year."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: (typeof result.data?.message === "string" ? result.data.message : "Academic year updated successfully.")
    };
}
