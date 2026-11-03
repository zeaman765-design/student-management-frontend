const readResult = async (request, path, options = { authenticated: true }) => {
    try {
        const result = await request(path, options);
        return result && result.response ? result : null;
    } catch {
        return null;
    }
};

// Sections are required for the page; classes only populate the optional
// selector. A denied or failed classes request must never hide sections.
export async function loadSectionsPageData({ request, canReadClasses }) {
    const [sectionsResult, classesResult] = await Promise.all([
        readResult(request, "/api/sections", { authenticated: true }),
        canReadClasses ? readResult(request, "/api/classes", { authenticated: true }) : Promise.resolve(null)
    ]);

    const sectionsValid = Boolean(
        sectionsResult && sectionsResult.response.ok && Array.isArray(sectionsResult.data)
    );
    const classesSucceeded = Boolean(
        classesResult && classesResult.response.ok && Array.isArray(classesResult.data)
    );

    return {
        sectionsResult,
        sectionsValid,
        sections: sectionsValid ? sectionsResult.data : [],
        classes: classesSucceeded ? classesResult.data : []
    };
}

/**
 * Create a new section.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   data: { name, classId, capacity }
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed creation
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function createSection({ request, data } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!data || typeof data !== "object") {
        return {
            ok: false,
            message: "Section data is required."
        };
    }

    const { name, classId, capacity } = data;

    if (!name || typeof name !== "string" || !name.trim()) {
        return {
            ok: false,
            message: "Section name is required."
        };
    }

    if (!classId || typeof classId !== "string" || !classId.trim()) {
        return {
            ok: false,
            message: "Class selection is required."
        };
    }

    let parsedCapacity = 40;
    if (capacity !== undefined && capacity !== null && capacity !== "") {
        const capNum = Number(capacity);
        if (!Number.isInteger(capNum) || capNum < 1) {
            return {
                ok: false,
                message: "Capacity must be a positive integer."
            };
        }
        parsedCapacity = capNum;
    }

    const body = {
        name: name.trim(),
        classId: classId.trim(),
        capacity: parsedCapacity
    };

    let result;
    try {
        result = await request("/api/sections", {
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
                message: message || "A section with this name already exists in this class."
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
            message: message || "Failed to create section."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: typeof result.data?.message === "string" ? result.data.message : "Section created successfully!"
    };
}

/**
 * Delete a single section by ID.
 *
 * Returns:
 *   { ok: true,  status, message }         — server confirmed deletion
 *   { ok: false, status?, message }         — validation error, server error, or network failure
 *
 * The caller is responsible for removing the row from local state only when
 * `ok === true`.  All failure cases retain the row.
 */
export async function deleteSection({ request, sectionId } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!sectionId || typeof sectionId !== "string" || !sectionId.trim()) {
        return {
            ok: false,
            message: "Section ID is required."
        };
    }

    const trimmedId = sectionId.trim();

    let result;
    try {
        result = await request(`/api/sections/${encodeURIComponent(trimmedId)}`, {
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
            message: message || "Failed to delete section."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        message: result.data?.message || "Section deleted successfully."
    };
}

/**
 * Update an existing section by ID.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   sectionId: ID of the section to update
 *   data: { name, classId, capacity }
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed update
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function updateSection({ request, sectionId, data } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!sectionId || typeof sectionId !== "string" || !sectionId.trim()) {
        return {
            ok: false,
            message: "Section ID is required."
        };
    }

    if (!data || typeof data !== "object") {
        return {
            ok: false,
            message: "Update data is required."
        };
    }

    const { name, classId, capacity } = data;

    if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
            return {
                ok: false,
                message: "Section name is required."
            };
        }
    }

    if (classId !== undefined) {
        if (typeof classId !== "string" || !classId.trim()) {
            return {
                ok: false,
                message: "Class selection is required."
            };
        }
    }

    if (capacity !== undefined) {
        if (!Number.isInteger(capacity) || capacity < 1) {
            return {
                ok: false,
                message: "Capacity must be a positive integer."
            };
        }
    }

    const body = {};
    if (name !== undefined) body.name = name.trim();
    if (classId !== undefined) body.classId = classId.trim();
    if (capacity !== undefined) body.capacity = capacity;

    if (Object.keys(body).length === 0) {
        return {
            ok: false,
            message: "At least one field to update is required."
        };
    }

    const trimmedId = sectionId.trim();

    let result;
    try {
        result = await request(`/api/sections/${encodeURIComponent(trimmedId)}`, {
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
            message: message || "Failed to update section."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: (typeof result.data?.message === "string" ? result.data.message : "Section updated successfully.")
    };
}