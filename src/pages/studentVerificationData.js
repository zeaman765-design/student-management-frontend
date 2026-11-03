/**
 * Data helpers and API wrappers for Student Identity Verification.
 *
 * Adheres strictly to the backend contracts:
 * - POST /api/students/:id/verification/challenge (admin issuance)
 * - POST /api/students/verification/verify (student code submission)
 * - GET  /api/users/admin (existing authorized user directory for user selection)
 *
 * Security and privacy rules:
 * - No arbitrary email input is accepted.
 * - Verification codes are never returned in responses and never stored in localStorage/sessionStorage.
 * - Claimant user ID is never sent in request bodies; it is derived server-side from session.
 */

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const VERIFICATION_CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Validates a 24-character hexadecimal MongoDB ObjectId string.
 */
export function isValidObjectId(value) {
    return typeof value === "string" && OBJECT_ID_PATTERN.test(value.trim());
}

/**
 * Validates a 43-character base64url verification code string.
 */
export function isValidVerificationCode(value) {
    return typeof value === "string" && VERIFICATION_CODE_PATTERN.test(value.trim());
}

/**
 * Validates a challenge ID string.
 */
export function isValidChallengeId(value) {
    return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 128;
}

/**
 * Formats an ISO expiration date string into a user-friendly string.
 */
export function formatVerificationExpiry(expiresAt) {
    if (!expiresAt) return "";
    try {
        const date = new Date(expiresAt);
        if (Number.isNaN(date.getTime())) return "";
        return date.toLocaleString();
    } catch {
        return "";
    }
}

/**
 * Evaluates whether a student record satisfies the backend's verification invariant.
 *
 * Backend verification invariant (enforced by backend/services/studentRecordAccess.js
 * and backend/services/permissionService.js):
 * A student is verified IF AND ONLY IF all three identity fields are present:
 * 1. linkedUser (User ObjectId)
 * 2. identityVerifiedAt (Date/timestamp)
 * 3. identityVerifiedBy (User ObjectId)
 *
 * Verification cannot be inferred from linkedUser alone or from identityVerifiedAt alone.
 */
export function isStudentVerified(student) {
    if (!student || typeof student !== "object") return false;
    const hasLinkedUser = Boolean(student.linkedUser && String(student.linkedUser).trim());
    const hasVerifiedAt = Boolean(student.identityVerifiedAt);
    const hasVerifiedBy = Boolean(student.identityVerifiedBy && String(student.identityVerifiedBy).trim());
    return hasLinkedUser && hasVerifiedAt && hasVerifiedBy;
}

/**
 * Evaluates whether a student record is eligible for verification challenge issuance.
 * The backend rejects issuance with HTTP 409 if any identity field is already set.
 */
export function isStudentLinkable(student) {
    if (!student || typeof student !== "object") return false;
    return !student.linkedUser && !student.identityVerifiedAt && !student.identityVerifiedBy;
}

/**
 * Issue a verification challenge for a student record and intended user.
 *
 * Parameters:
 *   request: injected authenticated request function (path, options) => Promise<{ response, data }>
 *   studentId: 24-character hex ID of the student
 *   intendedUserId: 24-character hex ID of the intended user account
 *
 * Returns:
 *   { ok: true,  status: 201, challengeId, expiresAt, message }
 *   { ok: false, status?, message, notReady? }
 */
export async function issueVerificationChallenge({ request, studentId, intendedUserId } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!studentId || typeof studentId !== "string" || !isValidObjectId(studentId)) {
        return {
            ok: false,
            message: "A valid student ID is required."
        };
    }

    if (!intendedUserId || typeof intendedUserId !== "string" || !isValidObjectId(intendedUserId)) {
        return {
            ok: false,
            message: "A valid intended user ID is required."
        };
    }

    const trimmedStudentId = studentId.trim();
    const trimmedUserId = intendedUserId.trim();

    let result;
    try {
        result = await request(`/api/students/${encodeURIComponent(trimmedStudentId)}/verification/challenge`, {
            method: "POST",
            authenticated: true,
            body: {
                intendedUser: trimmedUserId
            }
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

    const status = result.response.status;
    const data = result.data || {};
    const backendMessage = typeof data.message === "string" ? data.message : "";

    if (!result.response.ok) {
        if (status === 503) {
            return {
                ok: false,
                status: 503,
                notReady: true,
                message: backendMessage || "Student verification service is currently unavailable or pending activation."
            };
        }
        if (status === 429) {
            return {
                ok: false,
                status: 429,
                message: backendMessage || "Verification cooldown is active. Please try again later."
            };
        }
        if (status === 409) {
            return {
                ok: false,
                status: 409,
                message: backendMessage || "This student record or user account is already verified or linked."
            };
        }
        if (status === 403) {
            return {
                ok: false,
                status: 403,
                message: backendMessage || "Only system administrators are authorized to issue verification challenges."
            };
        }
        if (status === 404) {
            return {
                ok: false,
                status: 404,
                message: backendMessage || "Student or user account not found."
            };
        }
        return {
            ok: false,
            status,
            message: backendMessage || "Failed to issue verification challenge."
        };
    }

    return {
        ok: true,
        status,
        challengeId: data.challengeId || "",
        expiresAt: data.expiresAt || "",
        message: backendMessage || "Verification challenge issued successfully."
    };
}

/**
 * Submit a student identity verification challenge and code.
 *
 * Parameters:
 *   request: injected authenticated request function
 *   challengeId: unique challenge identifier string
 *   code: 43-character base64url verification code
 *
 * Security:
 *   - The claimant identity is never passed by the client; it is derived server-side.
 *   - Never stores code in memory longer than the request duration.
 *
 * Returns:
 *   { ok: true,  status: 200, studentId, linkedUser, verifiedAt, message }
 *   { ok: false, status?, message, notReady?, expired?, cooldown? }
 */
export async function verifyStudentCode({ request, challengeId, code } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!challengeId || typeof challengeId !== "string" || !challengeId.trim()) {
        return {
            ok: false,
            message: "A valid challenge ID is required."
        };
    }

    const trimmedCode = typeof code === "string" ? code.trim() : "";
    if (!trimmedCode || !isValidVerificationCode(trimmedCode)) {
        return {
            ok: false,
            message: "Verification code must be exactly 43 URL-safe characters."
        };
    }

    const trimmedChallengeId = challengeId.trim();

    let result;
    try {
        result = await request("/api/students/verification/verify", {
            method: "POST",
            authenticated: true,
            body: {
                challengeId: trimmedChallengeId,
                code: trimmedCode
            }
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

    const status = result.response.status;
    const data = result.data || {};
    const backendMessage = typeof data.message === "string" ? data.message : "";

    if (!result.response.ok) {
        if (status === 503) {
            return {
                ok: false,
                status: 503,
                notReady: true,
                message: backendMessage || "Student verification service is currently unavailable or pending activation."
            };
        }
        if (status === 410) {
            return {
                ok: false,
                status: 410,
                expired: true,
                message: backendMessage || "This verification challenge has expired. Please contact an administrator."
            };
        }
        if (status === 429) {
            return {
                ok: false,
                status: 429,
                cooldown: true,
                message: backendMessage || "Too many failed attempts. Verification is locked. Please try again later."
            };
        }
        if (status === 403) {
            return {
                ok: false,
                status: 403,
                message: backendMessage || "This verification challenge is bound to another user account."
            };
        }
        if (status === 409) {
            return {
                ok: false,
                status: 409,
                message: backendMessage || "This verification challenge has already been used."
            };
        }
        if (status === 404) {
            return {
                ok: false,
                status: 404,
                message: backendMessage || "Verification challenge not found."
            };
        }
        return {
            ok: false,
            status,
            message: backendMessage || "Failed to verify student code."
        };
    }

    return {
        ok: true,
        status,
        studentId: data.studentId || "",
        linkedUser: data.linkedUser || "",
        verifiedAt: data.verifiedAt || "",
        message: backendMessage || "Identity verified successfully. Student record is now linked."
    };
}

/**
 * Load users list via existing authorized administrator endpoint GET /api/users/admin
 * to populate the user selector safely without arbitrary email entry.
 *
 * Parameters:
 *   request: injected authenticated request function
 *
 * Returns:
 *   { ok: true, users: [{ _id, name, email, role }] }
 *   { ok: false, users: [], message }
 */
export async function loadVerificationEligibleUsers({ request } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            users: [],
            message: "A valid request function is required."
        };
    }

    let result;
    try {
        result = await request("/api/users/admin", {
            method: "GET",
            authenticated: true
        });
    } catch {
        return {
            ok: false,
            users: [],
            message: "Could not connect to the server."
        };
    }

    if (!result || !result.response || !result.response.ok) {
        return {
            ok: false,
            users: [],
            message: result?.data?.message || "Failed to load user accounts."
        };
    }

    if (!Array.isArray(result.data?.users)) {
        return {
            ok: false,
            users: [],
            message: "The server returned an invalid users response."
        };
    }

    const users = result.data.users
        .filter((u) => u && typeof u === "object")
        .map((u) => ({
            _id: String(u._id || ""),
            name: String(u.name || "Unknown"),
            email: String(u.email || ""),
            role: String(u.role || "user")
        }))
        .filter((u) => isValidObjectId(u._id));

    return {
        ok: true,
        users,
        message: ""
    };
}
