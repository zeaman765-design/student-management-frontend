/**
 * Data helpers for the Classes page.
 *
 * Each helper accepts an injected `request` function matching the signature:
 *   request(path, { method, authenticated, body }) => Promise<{ response, data }>
 */

/**
 * Create a new class.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   data: { name, academicYear }
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed creation
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function createClass({ request, data } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!data || typeof data !== "object") {
        return {
            ok: false,
            message: "Class data is required."
        };
    }

    const { name, academicYear } = data;

    if (!name || typeof name !== "string" || !name.trim()) {
        return {
            ok: false,
            message: "Class name is required."
        };
    }

    if (!academicYear || typeof academicYear !== "string" || !academicYear.trim()) {
        return {
            ok: false,
            message: "Academic year selection is required."
        };
    }

    const body = {
        name: name.trim(),
        academicYear: academicYear.trim()
    };

    let result;
    try {
        result = await request("/api/classes", {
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
                message: message || "A class with this name already exists in this academic year."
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
            message: message || "Failed to create class."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: typeof result.data?.message === "string" ? result.data.message : "Class created successfully!"
    };
}

/**
 * Delete an existing class by ID.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   classId: ID of the class to delete
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed deletion
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function deleteClass({ request, classId } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!classId || typeof classId !== "string" || !classId.trim()) {
        return {
            ok: false,
            message: "Class ID is required."
        };
    }

    const trimmedId = classId.trim();

    let result;
    try {
        result = await request(`/api/classes/${encodeURIComponent(trimmedId)}`, {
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
        if (result.response.status === 409) {
            return {
                ok: false,
                status: 409,
                message: message || "Cannot delete class with existing sections or students."
            };
        }
        if (result.response.status === 404) {
            return {
                ok: false,
                status: 404,
                message: message || "Class not found."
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
            message: message || "Failed to delete class."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: typeof result.data?.message === "string" ? result.data.message : "Class deleted successfully!"
    };
}

/**
 * Update an existing class by ID.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   classId: ID of the class to update
 *   data: { name, academicYear }
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed update
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function updateClass({ request, classId, data } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!classId || typeof classId !== "string" || !classId.trim()) {
        return {
            ok: false,
            message: "Class ID is required."
        };
    }

    if (!data || typeof data !== "object") {
        return {
            ok: false,
            message: "Update data is required."
        };
    }

    const { name, academicYear } = data;

    if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
            return {
                ok: false,
                message: "Class name is required."
            };
        }
    }

    if (academicYear !== undefined) {
        if (typeof academicYear !== "string" || !academicYear.trim()) {
            return {
                ok: false,
                message: "Academic year selection is required."
            };
        }
    }

    const body = {};
    if (name !== undefined) body.name = name.trim();
    if (academicYear !== undefined) body.academicYear = academicYear.trim();

    if (Object.keys(body).length === 0) {
        return {
            ok: false,
            message: "At least one field to update is required."
        };
    }

    const trimmedId = classId.trim();

    let result;
    try {
        result = await request(`/api/classes/${encodeURIComponent(trimmedId)}`, {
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
            message: message || "Failed to update class."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: (typeof result.data?.message === "string" ? result.data.message : "Class updated successfully.")
    };
}
