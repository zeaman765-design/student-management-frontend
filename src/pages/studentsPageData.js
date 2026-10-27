/**
 * Data helpers for the Students page.
 *
 * Each helper accepts an injected `request` function matching the signature:
 *   request(path, { method, authenticated, body }) => Promise<{ response, data }>
 */

/**
 * Update an existing student by ID.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   studentId: ID of the student to update
 *   data: { name, age, department, year, class, section }
 *
 * Returns:
 *   { ok: true,  status, data, message }   — server confirmed update
 *   { ok: false, status?, message }        — validation error, conflict, server error, or network failure
 */
export async function updateStudent({ request, studentId, data } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!studentId || typeof studentId !== "string" || !studentId.trim()) {
        return {
            ok: false,
            message: "Student ID is required."
        };
    }

    if (!data || typeof data !== "object") {
        return {
            ok: false,
            message: "Update data is required."
        };
    }

    const { name, age, department, year } = data;
    const classVal = data.class !== undefined ? data.class : data.classId;
    const sectionVal = data.section !== undefined ? data.section : data.sectionId;

    if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
            return {
                ok: false,
                message: "Student name is required."
            };
        }
    }

    if (age !== undefined) {
        if (!Number.isInteger(age) || age < 15 || age > 100) {
            return {
                ok: false,
                message: "Age must be an integer between 15 and 100."
            };
        }
    }

    if (department !== undefined) {
        if (typeof department !== "string" || !department.trim()) {
            return {
                ok: false,
                message: "Department is required."
            };
        }
    }

    if (year !== undefined) {
        if (!Number.isInteger(year) || year < 1 || year > 6) {
            return {
                ok: false,
                message: "Year must be an integer between 1 and 6."
            };
        }
    }

    if (classVal !== undefined) {
        if (classVal !== null && (typeof classVal !== "string" || !classVal.trim())) {
            return {
                ok: false,
                message: "Class ID must be a valid identifier or null."
            };
        }
    }

    if (sectionVal !== undefined) {
        if (sectionVal !== null && (typeof sectionVal !== "string" || !sectionVal.trim())) {
            return {
                ok: false,
                message: "Section ID must be a valid identifier or null."
            };
        }
    }

    if (classVal === null && sectionVal !== null && sectionVal !== undefined) {
        return {
            ok: false,
            message: "A student cannot be assigned to a section without an assigned class."
        };
    }

    const body = {};
    if (name !== undefined) body.name = name.trim();
    if (age !== undefined) body.age = age;
    if (department !== undefined) body.department = department.trim();
    if (year !== undefined) body.year = year;
    if (classVal !== undefined) body.class = classVal === null ? null : classVal.trim();
    if (sectionVal !== undefined) body.section = sectionVal === null ? null : sectionVal.trim();

    if (Object.keys(body).length === 0) {
        return {
            ok: false,
            message: "At least one field to update is required."
        };
    }

    const trimmedId = studentId.trim();

    let result;
    try {
        result = await request(`/api/students/${encodeURIComponent(trimmedId)}`, {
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
            message: message || "Failed to update student."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        data: result.data,
        message: (typeof result.data?.message === "string" ? result.data.message : "Student updated successfully.")
    };
}

/**
 * Resolve a displayable class name for a student record.
 *
 * Parameters:
 *   studentClass: populated class object, class ID string, null, or undefined
 *   classes: optional list of loaded class objects [{ _id, name }]
 *
 * Returns:
 *   Readable class name string, or "—" if not assigned or unresolvable.
 */
export function getStudentClassLabel(studentClass, classes = []) {
    if (!studentClass) {
        return "—";
    }

    if (typeof studentClass === "object") {
        if (typeof studentClass.name === "string" && studentClass.name.trim()) {
            return studentClass.name.trim();
        }
        const id = studentClass._id || studentClass.id;
        if (id && Array.isArray(classes)) {
            const matched = classes.find((c) => String(c?._id) === String(id));
            if (typeof matched?.name === "string" && matched.name.trim()) {
                return matched.name.trim();
            }
        }
        return "—";
    }

    if (typeof studentClass === "string") {
        const trimmed = studentClass.trim();
        if (!trimmed) {
            return "—";
        }
        if (Array.isArray(classes)) {
            const matched = classes.find(
                (c) => String(c?._id) === String(trimmed) || String(c?.name) === String(trimmed)
            );
            if (typeof matched?.name === "string" && matched.name.trim()) {
                return matched.name.trim();
            }
        }
        return "—";
    }

    return "—";
}

/**
 * Resolve a displayable section name for a student record.
 *
 * Parameters:
 *   studentSection: populated section object, section ID string, null, or undefined
 *   sections: optional list of loaded section objects [{ _id, name }]
 *
 * Returns:
 *   Readable section name string, or "—" if not assigned or unresolvable.
 */
export function getStudentSectionLabel(studentSection, sections = []) {
    if (!studentSection) {
        return "—";
    }

    if (typeof studentSection === "object") {
        if (typeof studentSection.name === "string" && studentSection.name.trim()) {
            return studentSection.name.trim();
        }
        const id = studentSection._id || studentSection.id;
        if (id && Array.isArray(sections)) {
            const matched = sections.find((s) => String(s?._id) === String(id));
            if (typeof matched?.name === "string" && matched.name.trim()) {
                return matched.name.trim();
            }
        }
        return "—";
    }

    if (typeof studentSection === "string") {
        const trimmed = studentSection.trim();
        if (!trimmed) {
            return "—";
        }
        if (Array.isArray(sections)) {
            const matched = sections.find(
                (s) => String(s?._id) === String(trimmed) || String(s?.name) === String(trimmed)
            );
            if (typeof matched?.name === "string" && matched.name.trim()) {
                return matched.name.trim();
            }
        }
        return "—";
    }

    return "—";
}

export const getStudentClassName = getStudentClassLabel;
export const getStudentSectionName = getStudentSectionLabel;

/**
 * Normalize class and section display names for a student record.
 *
 * Parameters:
 *   student: student record { class, section, ... }
 *   options: { classes, sections }
 *
 * Returns:
 *   { className, sectionName }
 */
export function formatStudentDisplay(student, { classes = [], sections = [] } = {}) {
    if (!student || typeof student !== "object") {
        return {
            className: "—",
            sectionName: "—"
        };
    }

    return {
        className: getStudentClassLabel(student.class, classes),
        sectionName: getStudentSectionLabel(student.section, sections)
    };
}
