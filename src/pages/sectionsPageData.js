const readResult = async (request, path) => {
    try {
        const result = await request(path);
        return result && result.response ? result : null;
    } catch {
        return null;
    }
};

// Sections are required for the page; classes only populate the optional
// selector. A denied or failed classes request must never hide sections.
export async function loadSectionsPageData({ request, canReadClasses }) {
    const [sectionsResult, classesResult] = await Promise.all([
        readResult(request, "/api/sections"),
        canReadClasses ? readResult(request, "/api/classes") : Promise.resolve(null)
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
            message: message || "Failed to delete section."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        message: result.data?.message || "Section deleted successfully."
    };
}