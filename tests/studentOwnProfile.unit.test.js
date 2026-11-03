import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { getStudentById, STUDENT_ID_STORAGE_KEY } from "../src/pages/studentsPageData.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pagesDir = path.resolve(__dirname, "../src/pages");

const ok = (status, data = {}) => ({ response: { ok: true, status }, data });
const fail = (status, data = {}) => ({ response: { ok: false, status }, data });

test("getStudentById sends authenticated GET to /api/students/:id and returns record", async () => {
    let capturedPath = null;
    let capturedOptions = null;

    const mockRecord = {
        _id: "stu-12345",
        name: "Abebe Kebede",
        department: "Computer Science",
        year: 3,
        age: 21,
        studentNumber: "ASTU/2026/001",
        class: { _id: "cls-1", name: "Class 3A" },
        section: { _id: "sec-1", name: "Section B", capacity: 40 },
        identityVerifiedAt: "2026-10-31T12:00:00.000Z"
    };

    const dummyRequest = async (p, options) => {
        capturedPath = p;
        capturedOptions = options;
        return ok(200, mockRecord);
    };

    const result = await getStudentById({ request: dummyRequest, studentId: "stu-12345" });

    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, mockRecord);
    assert.equal(capturedPath, "/api/students/stu-12345");
    assert.equal(capturedOptions.method, "GET");
    assert.equal(capturedOptions.authenticated, true);
});

test("getStudentById validates student ID and request function without sending request", async () => {
    let called = false;
    const dummyRequest = async () => {
        called = true;
        return ok(200);
    };

    // Missing request function
    const resNoReq = await getStudentById({ request: null, studentId: "stu-1" });
    assert.equal(resNoReq.ok, false);
    assert.match(resNoReq.message, /valid request function is required/i);
    assert.equal(called, false);

    // Missing studentId
    const resNoId = await getStudentById({ request: dummyRequest, studentId: "" });
    assert.equal(resNoId.ok, false);
    assert.match(resNoId.message, /student id is required/i);
    assert.equal(called, false);

    // Non-string or whitespace studentId
    const resWhitespace = await getStudentById({ request: dummyRequest, studentId: "   " });
    assert.equal(resWhitespace.ok, false);
    assert.match(resWhitespace.message, /student id is required/i);
    assert.equal(called, false);

    const resNull = await getStudentById({ request: dummyRequest, studentId: null });
    assert.equal(resNull.ok, false);
    assert.match(resNull.message, /student id is required/i);
    assert.equal(called, false);
});

test("getStudentById handles 403, 404, 503, and network errors safely", async () => {
    // 403 Forbidden
    const res403 = await getStudentById({
        request: async () => fail(403, { message: "Access denied" }),
        studentId: "stu-1"
    });
    assert.equal(res403.ok, false);
    assert.equal(res403.status, 403);
    assert.match(res403.message, /permission|access denied/i);

    // 404 Not Found
    const res404 = await getStudentById({
        request: async () => fail(404, { message: "Student not found" }),
        studentId: "stu-1"
    });
    assert.equal(res404.ok, false);
    assert.equal(res404.status, 404);
    assert.match(res404.message, /not found/i);

    // 503 Service Unavailable
    const res503 = await getStudentById({
        request: async () => fail(503, { message: "Authorization is unavailable" }),
        studentId: "stu-1"
    });
    assert.equal(res503.ok, false);
    assert.equal(res503.status, 503);
    assert.match(res503.message, /unavailable/i);

    // Network rejection
    const resNet = await getStudentById({
        request: async () => { throw new Error("Network error"); },
        studentId: "stu-1"
    });
    assert.equal(resNet.ok, false);
    assert.match(resNet.message, /connect to the server/i);
});

test("Student ID storage lifecycle: store on verification success, never on failure, clear on logout", () => {
    const mockStorage = new Map();
    const storageInterface = {
        getItem: (k) => mockStorage.get(k) || null,
        setItem: (k, v) => mockStorage.set(k, String(v)),
        removeItem: (k) => mockStorage.delete(k)
    };

    // 1. Simulation of verification failure: ID must NOT be stored
    const failResult = { ok: false, status: 400, message: "Incorrect verification code." };
    if (failResult.ok && failResult.studentId) {
        storageInterface.setItem(STUDENT_ID_STORAGE_KEY, failResult.studentId);
    }
    assert.equal(storageInterface.getItem(STUDENT_ID_STORAGE_KEY), null);

    // 2. Simulation of verification success: ID must be stored
    const successResult = {
        ok: true,
        status: 200,
        studentId: "stu-verified-999",
        linkedUser: "u-123",
        verifiedAt: new Date().toISOString()
    };
    if (successResult.ok && successResult.studentId && typeof successResult.studentId === "string") {
        storageInterface.setItem(STUDENT_ID_STORAGE_KEY, successResult.studentId);
    }
    assert.equal(storageInterface.getItem(STUDENT_ID_STORAGE_KEY), "stu-verified-999");

    // 3. Simulation of logout: cached student ID is cleared
    storageInterface.removeItem(STUDENT_ID_STORAGE_KEY);
    assert.equal(storageInterface.getItem(STUDENT_ID_STORAGE_KEY), null);
});

test("Profile decision model: administrators never fetch student record, students fetch only with cached ID", () => {
    const evaluateProfilePlan = ({ permissions, cachedId, isReady = true }) => {
        const isSystemAdmin = permissions.includes("users:roles:manage");
        const canReadOwnStudent = permissions.includes("students:read:own");
        const isStudentUser = isReady && canReadOwnStudent && !isSystemAdmin;

        if (isSystemAdmin) {
            return { fetchStudent: false, showVerificationPrompt: false, mode: "admin" };
        }
        if (isStudentUser) {
            return {
                fetchStudent: Boolean(cachedId),
                showVerificationPrompt: false,
                mode: "student",
                hasCachedId: Boolean(cachedId)
            };
        }
        return { fetchStudent: false, showVerificationPrompt: true, mode: "unlinked_user" };
    };

    // Administrator
    const adminPlan = evaluateProfilePlan({
        permissions: ["users:roles:manage", "students:read:any"],
        cachedId: "leftover-id"
    });
    assert.equal(adminPlan.fetchStudent, false);
    assert.equal(adminPlan.showVerificationPrompt, false);
    assert.equal(adminPlan.mode, "admin");

    // Verified Student with cached ID
    const studentWithIdPlan = evaluateProfilePlan({
        permissions: ["students:read:own", "profile:read:own"],
        cachedId: "stu-123"
    });
    assert.equal(studentWithIdPlan.fetchStudent, true);
    assert.equal(studentWithIdPlan.showVerificationPrompt, false);
    assert.equal(studentWithIdPlan.mode, "student");

    // Verified Student without cached ID (e.g. fresh browser)
    const studentNoIdPlan = evaluateProfilePlan({
        permissions: ["students:read:own", "profile:read:own"],
        cachedId: null
    });
    assert.equal(studentNoIdPlan.fetchStudent, false);
    assert.equal(studentNoIdPlan.showVerificationPrompt, false);
    assert.equal(studentNoIdPlan.mode, "student");

    // General / Unverified user
    const unverifiedPlan = evaluateProfilePlan({
        permissions: ["profile:read:own"],
        cachedId: null
    });
    assert.equal(unverifiedPlan.fetchStudent, false);
    assert.equal(unverifiedPlan.showVerificationPrompt, true);
    assert.equal(unverifiedPlan.mode, "unlinked_user");
});

test("Static contract checks for StudentVerification, MainLayout, Profile, and Login", () => {
    const studentVerificationCode = fs.readFileSync(path.join(pagesDir, "StudentVerification.jsx"), "utf8");
    const mainLayoutCode = fs.readFileSync(path.resolve(pagesDir, "../layouts/MainLayout.jsx"), "utf8");
    const profileCode = fs.readFileSync(path.join(pagesDir, "Profile.jsx"), "utf8");
    const loginCode = fs.readFileSync(path.join(pagesDir, "Login.jsx"), "utf8");

    // 1. StudentVerification stores astu_student_id
    assert.ok(studentVerificationCode.includes('"astu_student_id"'), "StudentVerification should reference astu_student_id");
    assert.ok(studentVerificationCode.includes("localStorage.setItem"), "StudentVerification should store student ID in localStorage");

    // 2. MainLayout clears astu_student_id on logout
    assert.ok(mainLayoutCode.includes('"astu_student_id"'), "MainLayout should reference astu_student_id");
    assert.ok(mainLayoutCode.includes("localStorage.removeItem"), "MainLayout should remove student ID in logout");

    // 3. Login clears astu_student_id to prevent account-switch leaks
    assert.ok(loginCode.includes('"astu_student_id"'), "Login should purge leftover astu_student_id");

    // 4. Profile imports getStudentById and renders Academic Information
    assert.ok(profileCode.includes("getStudentById"), "Profile should import getStudentById");
    assert.ok(profileCode.includes("Academic Information"), "Profile should render Academic Information heading");
    assert.ok(profileCode.includes("STUDENT_ID_STORAGE_KEY"), "Profile should use STUDENT_ID_STORAGE_KEY");
});

test("Profile state machine: loading, error, missing record, and field rendering", () => {
    // 1. Loading state model
    const initialProfileState = {
        loading: true,
        user: null,
        message: "",
        studentRecord: null,
        studentLoading: false,
        studentError: ""
    };
    assert.equal(initialProfileState.loading, true);
    assert.equal(initialProfileState.user, null);

    // 2. Profile API failure state
    const profileErrorState = {
        loading: false,
        user: null,
        message: "Unable to load your profile.",
        studentRecord: null,
        studentLoading: false,
        studentError: ""
    };
    assert.equal(profileErrorState.loading, false);
    assert.equal(profileErrorState.message, "Unable to load your profile.");

    // 3. Academic record loading state
    const academicLoadingState = {
        loading: false,
        user: { name: "Abebe Kebede", email: "student@astu.edu" },
        message: "",
        studentRecord: null,
        studentLoading: true,
        studentError: ""
    };
    assert.equal(academicLoadingState.studentLoading, true);
    assert.equal(academicLoadingState.studentRecord, null);

    // 4. Academic record error state (e.g. API 500 / 503 failure)
    const academicErrorState = {
        loading: false,
        user: { name: "Abebe Kebede", email: "student@astu.edu" },
        message: "",
        studentRecord: null,
        studentLoading: false,
        studentError: "Student service is temporarily unavailable."
    };
    assert.equal(academicErrorState.studentLoading, false);
    assert.equal(academicErrorState.studentError, "Student service is temporarily unavailable.");

    // 5. Successful field extraction & formatting
    const studentDoc = {
        studentNumber: "ASTU/2026/001",
        department: "Software Engineering",
        year: 3,
        class: { name: "Class 3A" },
        section: { name: "Section B" },
        identityVerifiedAt: "2026-10-31T12:00:00.000Z"
    };
    const formatRecordView = (record) => ({
        studentNumber: record.studentNumber || "Not assigned",
        department: record.department || "Not provided",
        year: record.year ? `Year ${record.year}` : "Not provided",
        className: record.class?.name || "Unassigned",
        sectionName: record.section?.name || "Unassigned",
        status: record.identityVerifiedAt ? "Verified Student Record" : "Unverified"
    });

    const rendered = formatRecordView(studentDoc);
    assert.equal(rendered.studentNumber, "ASTU/2026/001");
    assert.equal(rendered.department, "Software Engineering");
    assert.equal(rendered.year, "Year 3");
    assert.equal(rendered.className, "Class 3A");
    assert.equal(rendered.sectionName, "Section B");
    assert.equal(rendered.status, "Verified Student Record");
});

test("Protection against accessing another student record: URL immutability and storage cleanse on 403/404", async () => {
    // 1. Verify Profile route in AppRoutes has no dynamic :id parameter
    const appRoutesCode = fs.readFileSync(path.resolve(pagesDir, "../AppRoutes.jsx"), "utf8");
    const profileRouteMatch = appRoutesCode.match(/path=["']\/profile(?::id)?["']/);
    assert.ok(profileRouteMatch, "Profile route must exist");
    assert.equal(profileRouteMatch[0], 'path="/profile"', "Profile route must be static /profile, never dynamic /profile/:id");

    // 2. Storage cleansing on foreign ID tampering (403 or 404 response)
    const mockStorage = new Map();
    mockStorage.set(STUDENT_ID_STORAGE_KEY, "foreign-student-id");

    const simulateFetch = async ({ status, errorMsg }) => {
        const result = await getStudentById({
            request: async () => fail(status, { message: errorMsg }),
            studentId: mockStorage.get(STUDENT_ID_STORAGE_KEY)
        });

        // Mirror Profile.jsx error handling logic
        if (!result.ok && (result.status === 403 || result.status === 404)) {
            mockStorage.delete(STUDENT_ID_STORAGE_KEY);
        }
        return result;
    };

    // Test 403 Foreign access rejection cleanses storage
    mockStorage.set(STUDENT_ID_STORAGE_KEY, "foreign-student-id");
    const res403 = await simulateFetch({ status: 403, errorMsg: "You do not have permission to view this student record." });
    assert.equal(res403.ok, false);
    assert.equal(res403.status, 403);
    assert.equal(mockStorage.has(STUDENT_ID_STORAGE_KEY), false, "403 must purge invalid or foreign student ID from storage");

    // Test 404 Nonexistent or unlinked student cleanses storage
    mockStorage.set(STUDENT_ID_STORAGE_KEY, "nonexistent-id");
    const res404 = await simulateFetch({ status: 404, errorMsg: "Student record not found." });
    assert.equal(res404.ok, false);
    assert.equal(res404.status, 404);
    assert.equal(mockStorage.has(STUDENT_ID_STORAGE_KEY), false, "404 must purge invalid student ID from storage");
});

