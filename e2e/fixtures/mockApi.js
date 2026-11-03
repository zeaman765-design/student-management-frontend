/**
 * Deterministic database-free API mocking for Playwright E2E tests.
 *
 * Intercepts all `/api/**` routes using page.route() to ensure no network calls
 * leave the browser, zero backend processes are required, and no database is touched.
 */

export function createMockJwt({ userId = "u-test-1", email = "test@astu.edu", role = "user" } = {}) {
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({
        userId,
        email,
        role,
        authorizationVersion: 0
    })).toString("base64url");
    return `${header}.${payload}.mockSignature`;
}

export const ADMIN_PERMISSIONS = Object.freeze([
    "academic_years:create",
    "academic_years:delete",
    "academic_years:read",
    "academic_years:update",
    "classes:create",
    "classes:delete",
    "classes:read",
    "classes:update",
    "profile:read:own",
    "sections:create",
    "sections:delete",
    "sections:read",
    "sections:update",
    "students:create",
    "students:delete",
    "students:read:any",
    "students:update",
    "users:delete",
    "users:read",
    "users:roles:manage"
]);

export const STUDENT_PERMISSIONS = Object.freeze([
    "students:read:own",
    "profile:read:own"
]);

export const UNVERIFIED_PERMISSIONS = Object.freeze([
    "profile:read:own"
]);

export const MOCK_STUDENT_RECORD = Object.freeze({
    _id: "stu-verified-101",
    name: "Abebe Kebede",
    age: 21,
    department: "Software Engineering",
    year: 3,
    class: {
        _id: "cls-1",
        name: "Class 3A"
    },
    section: {
        _id: "sec-1",
        name: "Section B",
        capacity: 40
    },
    studentNumber: "ASTU/2026/001",
    linkedUser: "u-student-1",
    identityVerifiedAt: "2026-10-31T12:00:00.000Z",
    identityVerifiedBy: "u-admin-1"
});

export const MOCK_CLASSES = Object.freeze([
    {
        _id: "cls-1",
        name: "Class 3A",
        academicYear: { _id: "ay-1", name: "2026/2027" }
    },
    {
        _id: "cls-2",
        name: "Class 4B",
        academicYear: { _id: "ay-1", name: "2026/2027" }
    }
]);

export const MOCK_ACADEMIC_YEARS = Object.freeze([
    {
        _id: "ay-1",
        name: "2026/2027",
        startDate: "2026-09-01T00:00:00.000Z",
        endDate: "2027-06-30T00:00:00.000Z",
        isCurrent: true
    },
    {
        _id: "ay-2",
        name: "2027/2028",
        startDate: "2027-09-01T00:00:00.000Z",
        endDate: "2028-06-30T00:00:00.000Z",
        isCurrent: false
    }
]);

export const MOCK_SECTIONS = Object.freeze([
    {
        _id: "sec-1",
        name: "Section B",
        capacity: 40,
        class: { _id: "cls-1", name: "Class 3A" }
    }
]);

export const MOCK_USERS = Object.freeze([
    {
        _id: "u-admin-1",
        name: "System Administrator",
        email: "admin@astu.edu",
        role: "admin"
    },
    {
        _id: "u-student-1",
        name: "Abebe Kebede",
        email: "student@astu.edu",
        role: "user"
    },
    {
        _id: "u-target-to-delete",
        name: "Obsolete User",
        email: "obsolete@astu.edu",
        role: "user"
    }
]);

/**
 * Configure comprehensive API route mocking on the Playwright page.
 */
export async function setupMockApi(page, {
    role = "admin", // "admin" | "student" | "unverified"
    studentId = "stu-verified-101",
    overrides = {}
} = {}) {
    const isStudent = role === "student";
    const isAdmin = role === "admin";

    const currentUser = isAdmin
        ? MOCK_USERS[0]
        : (isStudent ? MOCK_USERS[1] : { _id: "u-new-1", name: "New User", email: "newuser@astu.edu", role: "user" });

    const permissions = isAdmin
        ? ADMIN_PERMISSIONS
        : (isStudent ? STUDENT_PERMISSIONS : UNVERIFIED_PERMISSIONS);

    const token = createMockJwt({
        userId: currentUser._id,
        email: currentUser.email,
        role: currentUser.role
    });

    // Track mutable lists for delete/create verification
    let academicYears = [...MOCK_ACADEMIC_YEARS];
    let classes = [...MOCK_CLASSES];
    let users = [...MOCK_USERS];
    const deleteCalls = [];

    await page.route((url) => url.pathname.startsWith("/api/"), async (route) => {
        const url = new URL(route.request().url());
        const pathname = url.pathname;
        const method = route.request().method();

        if (!pathname.startsWith("/api/")) {
            return route.continue();
        }

        // 1. Auth routes
        if (pathname === "/api/auth/register" && method === "POST") {
            const body = route.request().postDataJSON() || {};
            if (!body.name || !body.email || !body.password) {
                return route.fulfill({ status: 400, json: { message: "Name, email, and password are required" } });
            }
            if (body.password.length < 8) {
                return route.fulfill({ status: 400, json: { message: "Password must be at least 8 characters" } });
            }
            if (body.email === "existing@astu.edu") {
                return route.fulfill({ status: 400, json: { message: "Email already exists" } });
            }
            return route.fulfill({
                status: 201,
                json: {
                    message: "User registered successfully",
                    user: { id: "u-new-reg", name: body.name, email: body.email, role: "user" }
                }
            });
        }

        if (pathname === "/api/auth/login" && method === "POST") {
            const body = route.request().postDataJSON() || {};
            if (!body.email || !body.password) {
                return route.fulfill({ status: 400, json: { message: "Email and password are required" } });
            }
            if (body.password === "wrongpassword") {
                return route.fulfill({ status: 401, json: { message: "Invalid email or password" } });
            }
            return route.fulfill({
                status: 200,
                json: {
                    message: "Login successful",
                    token,
                    user: { id: currentUser._id, name: currentUser.name, email: currentUser.email, role: currentUser.role }
                }
            });
        }

        if (pathname === "/api/auth/logout" && method === "POST") {
            return route.fulfill({ status: 200, json: { message: "Logout successful" } });
        }

        if (pathname === "/api/auth/permissions" && method === "GET") {
            return route.fulfill({ status: 200, json: { permissions } });
        }

        // 2. User profile & admin list
        if (pathname === "/api/users/profile" && method === "GET") {
            return route.fulfill({
                status: 200,
                json: { message: "Profile retrieved successfully", user: currentUser }
            });
        }

        if (pathname === "/api/users/admin" && method === "GET") {
            if (!isAdmin) {
                return route.fulfill({ status: 403, json: { message: "Access denied" } });
            }
            return route.fulfill({ status: 200, json: { message: "Users retrieved successfully", users } });
        }

        if (pathname.startsWith("/api/users/") && method === "DELETE") {
            const id = pathname.replace("/api/users/", "");
            if (id === currentUser._id) {
                return route.fulfill({ status: 403, json: { message: "You cannot delete your own account." } });
            }
            deleteCalls.push({ type: "user", id });
            users = users.filter((u) => u._id !== id);
            return route.fulfill({ status: 200, json: { message: "User deleted successfully." } });
        }

        // 3. Students endpoints
        if (pathname === "/api/students" && method === "GET") {
            if (!isAdmin) {
                return route.fulfill({ status: 403, json: { message: "Access denied" } });
            }
            return route.fulfill({
                status: 200,
                json: [
                    {
                        _id: "stu-1",
                        name: "Abebe Kebede",
                        age: 21,
                        department: "Software Engineering",
                        year: 3,
                        class: { _id: "cls-1", name: "Class 3A" },
                        section: { _id: "sec-1", name: "Section B" }
                    }
                ]
            });
        }

        if (pathname === `/api/students/${studentId}` && method === "GET") {
            return route.fulfill({ status: 200, json: MOCK_STUDENT_RECORD });
        }

        if (pathname === "/api/students/verification/verify" && method === "POST") {
            const body = route.request().postDataJSON() || {};
            if (!body.challengeId || !body.code) {
                return route.fulfill({ status: 400, json: { message: "Challenge ID and verification code are required" } });
            }
            if (body.code.length !== 43) {
                return route.fulfill({ status: 400, json: { message: "Verification code must be exactly 43 URL-safe characters" } });
            }
            if (body.code === "invalid_code_00000000000000000000000000000") {
                return route.fulfill({ status: 400, json: { message: "Invalid verification code", attemptsRemaining: 2 } });
            }
            return route.fulfill({
                status: 200,
                json: {
                    message: "Identity verified successfully. Student record is now linked.",
                    studentId: "stu-verified-101",
                    linkedUser: currentUser._id,
                    verifiedAt: new Date().toISOString()
                }
            });
        }

        // 4. Academic Years endpoints
        if (pathname === "/api/academic-years" && method === "GET") {
            return route.fulfill({ status: 200, json: academicYears });
        }

        if (pathname.startsWith("/api/academic-years/") && method === "DELETE") {
            const id = pathname.replace("/api/academic-years/", "");
            deleteCalls.push({ type: "academic_year", id });
            academicYears = academicYears.filter((ay) => ay._id !== id);
            return route.fulfill({ status: 200, json: { message: "Academic year deleted successfully." } });
        }

        // 5. Classes endpoints
        if (pathname === "/api/classes" && method === "GET") {
            return route.fulfill({ status: 200, json: classes });
        }

        if (pathname.startsWith("/api/classes/") && method === "DELETE") {
            const id = pathname.replace("/api/classes/", "");
            deleteCalls.push({ type: "class", id });
            classes = classes.filter((c) => c._id !== id);
            return route.fulfill({ status: 200, json: { message: "Class deleted successfully!" } });
        }

        // 6. Sections endpoints
        if (pathname === "/api/sections" && method === "GET") {
            return route.fulfill({ status: 200, json: MOCK_SECTIONS });
        }

        // Fallback for any other /api routes
        return route.fulfill({ status: 200, json: {} });
    });

    return {
        token,
        currentUser,
        permissions,
        deleteCalls,
        getAcademicYears: () => academicYears,
        getClasses: () => classes,
        getUsers: () => users
    };
}

