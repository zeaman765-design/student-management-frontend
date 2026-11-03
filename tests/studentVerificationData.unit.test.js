import assert from "node:assert/strict";
import test from "node:test";
import {
    formatVerificationExpiry,
    issueVerificationChallenge,
    isValidChallengeId,
    isValidObjectId,
    isValidVerificationCode,
    loadVerificationEligibleUsers,
    verifyStudentCode,
    isStudentVerified,
    isStudentLinkable
} from "../src/pages/studentVerificationData.js";

const VALID_STUDENT_ID = "507f1f77bcf86cd799439011";
const VALID_USER_ID = "507f1f77bcf86cd799439022";
const VALID_CODE = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1v"; // 43 chars
const VALID_CHALLENGE_ID = "challenge-uuid-12345";

const ok = (status, data = {}) => ({ response: { ok: true, status }, data });
const fail = (status, data = {}) => ({ response: { ok: false, status }, data });

test("formatVerificationExpiry returns formatted date for valid ISO string", () => {
    const formatted = formatVerificationExpiry("2026-10-29T12:00:00.000Z");
    assert.ok(formatted.length > 0);
    assert.equal(formatVerificationExpiry(""), "");
    assert.equal(formatVerificationExpiry(null), "");
    assert.equal(formatVerificationExpiry("not-a-date"), "");
});

test("validation helpers correctly identify valid and invalid formats", () => {
    assert.equal(isValidObjectId(VALID_STUDENT_ID), true);
    assert.equal(isValidObjectId("invalid-id"), false);
    assert.equal(isValidObjectId(""), false);
    assert.equal(isValidObjectId(null), false);

    assert.equal(isValidVerificationCode(VALID_CODE), true);
    assert.equal(isValidVerificationCode("short-code"), false);
    assert.equal(isValidVerificationCode(`${VALID_CODE}extra`), false);
    assert.equal(isValidVerificationCode(VALID_CODE.replace("A", "@")), false);
    assert.equal(isValidVerificationCode(""), false);
    assert.equal(isValidVerificationCode(null), false);

    assert.equal(isValidChallengeId(VALID_CHALLENGE_ID), true);
    assert.equal(isValidChallengeId(""), false);
    assert.equal(isValidChallengeId("   "), false);
    assert.equal(isValidChallengeId(null), false);
});

test("issueVerificationChallenge rejects invalid inputs without sending request", async () => {
    let called = false;
    const dummyRequest = async () => {
        called = true;
        return ok(201);
    };

    const res1 = await issueVerificationChallenge({ request: null, studentId: VALID_STUDENT_ID, intendedUserId: VALID_USER_ID });
    assert.equal(res1.ok, false);
    assert.equal(called, false);

    const res2 = await issueVerificationChallenge({ request: dummyRequest, studentId: "not-an-id", intendedUserId: VALID_USER_ID });
    assert.equal(res2.ok, false);
    assert.match(res2.message, /valid student ID/i);
    assert.equal(called, false);

    const res3 = await issueVerificationChallenge({ request: dummyRequest, studentId: VALID_STUDENT_ID, intendedUserId: "invalid-user" });
    assert.equal(res3.ok, false);
    assert.match(res3.message, /valid intended user ID/i);
    assert.equal(called, false);
});

test("issueVerificationChallenge dispatches authenticated POST with intendedUser body", async () => {
    let capturedPath = "";
    let capturedOptions = null;

    const mockRequest = async (path, options) => {
        capturedPath = path;
        capturedOptions = options;
        return ok(201, {
            message: "Verification challenge issued successfully",
            challengeId: VALID_CHALLENGE_ID,
            expiresAt: "2026-10-29T12:15:00.000Z"
        });
    };

    const result = await issueVerificationChallenge({
        request: mockRequest,
        studentId: VALID_STUDENT_ID,
        intendedUserId: VALID_USER_ID
    });

    assert.equal(result.ok, true);
    assert.equal(result.status, 201);
    assert.equal(result.challengeId, VALID_CHALLENGE_ID);
    assert.equal(result.expiresAt, "2026-10-29T12:15:00.000Z");
    assert.equal(capturedPath, `/api/students/${VALID_STUDENT_ID}/verification/challenge`);
    assert.equal(capturedOptions.method, "POST");
    assert.equal(capturedOptions.authenticated, true);
    assert.deepEqual(capturedOptions.body, { intendedUser: VALID_USER_ID });
    // Verify no arbitrary email or claimant is sent
    assert.equal("email" in capturedOptions.body, false);
    assert.equal("claimant" in capturedOptions.body, false);
});

test("issueVerificationChallenge handles 503 readiness disabled cleanly", async () => {
    const mockRequest = async () => fail(503, { message: "Student verification service is not ready" });

    const result = await issueVerificationChallenge({
        request: mockRequest,
        studentId: VALID_STUDENT_ID,
        intendedUserId: VALID_USER_ID
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.notReady, true);
    assert.equal(result.message, "Student verification service is not ready");
});

test("issueVerificationChallenge handles 429 cooldown active cleanly", async () => {
    const mockRequest = async () => fail(429, {
        message: "Cannot issue a new verification challenge while cooldown is active. Cooldown expires in 25 minute(s)."
    });

    const result = await issueVerificationChallenge({
        request: mockRequest,
        studentId: VALID_STUDENT_ID,
        intendedUserId: VALID_USER_ID
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 429);
    assert.match(result.message, /cooldown expires in 25 minute\(s\)/i);
});

test("issueVerificationChallenge handles 409 already verified conflict cleanly", async () => {
    const mockRequest = async () => fail(409, {
        message: "This student identity record has already been verified"
    });

    const result = await issueVerificationChallenge({
        request: mockRequest,
        studentId: VALID_STUDENT_ID,
        intendedUserId: VALID_USER_ID
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 409);
    assert.match(result.message, /already been verified/i);
});

test("issueVerificationChallenge handles network errors safely", async () => {
    const mockRequest = async () => {
        throw new Error("Network offline");
    };

    const result = await issueVerificationChallenge({
        request: mockRequest,
        studentId: VALID_STUDENT_ID,
        intendedUserId: VALID_USER_ID
    });

    assert.equal(result.ok, false);
    assert.equal(result.message, "Could not connect to the server.");
});

test("verifyStudentCode rejects invalid inputs without sending request", async () => {
    let called = false;
    const dummyRequest = async () => {
        called = true;
        return ok(200);
    };

    const res1 = await verifyStudentCode({ request: null, challengeId: VALID_CHALLENGE_ID, code: VALID_CODE });
    assert.equal(res1.ok, false);
    assert.equal(called, false);

    const res2 = await verifyStudentCode({ request: dummyRequest, challengeId: "", code: VALID_CODE });
    assert.equal(res2.ok, false);
    assert.match(res2.message, /valid challenge ID/i);
    assert.equal(called, false);

    const res3 = await verifyStudentCode({ request: dummyRequest, challengeId: VALID_CHALLENGE_ID, code: "short" });
    assert.equal(res3.ok, false);
    assert.match(res3.message, /43 URL-safe characters/i);
    assert.equal(called, false);
});

test("verifyStudentCode dispatches authenticated POST and server derives claimant", async () => {
    let capturedPath = "";
    let capturedOptions = null;

    const mockRequest = async (path, options) => {
        capturedPath = path;
        capturedOptions = options;
        return ok(200, {
            message: "Identity verified successfully. Student record is now linked.",
            studentId: VALID_STUDENT_ID,
            linkedUser: VALID_USER_ID,
            verifiedAt: "2026-10-29T12:05:00.000Z"
        });
    };

    const result = await verifyStudentCode({
        request: mockRequest,
        challengeId: VALID_CHALLENGE_ID,
        code: VALID_CODE
    });

    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.equal(result.studentId, VALID_STUDENT_ID);
    assert.equal(result.linkedUser, VALID_USER_ID);
    assert.equal(capturedPath, "/api/students/verification/verify");
    assert.equal(capturedOptions.method, "POST");
    assert.equal(capturedOptions.authenticated, true);
    assert.deepEqual(capturedOptions.body, {
        challengeId: VALID_CHALLENGE_ID,
        code: VALID_CODE
    });
    // Critical: client never specifies claimant user ID
    assert.equal("claimant" in capturedOptions.body, false);
    assert.equal("claimantUserId" in capturedOptions.body, false);
    assert.equal("userId" in capturedOptions.body, false);
});

test("verifyStudentCode handles 400 incorrect code with attempts remaining", async () => {
    const mockRequest = async () => fail(400, {
        message: "Incorrect verification code. 4 attempt(s) remaining."
    });

    const result = await verifyStudentCode({
        request: mockRequest,
        challengeId: VALID_CHALLENGE_ID,
        code: VALID_CODE
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.match(result.message, /4 attempt\(s\) remaining/i);
});

test("verifyStudentCode handles 410 expired challenge cleanly", async () => {
    const mockRequest = async () => fail(410, {
        message: "This verification challenge has expired. Please contact an administrator."
    });

    const result = await verifyStudentCode({
        request: mockRequest,
        challengeId: VALID_CHALLENGE_ID,
        code: VALID_CODE
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 410);
    assert.equal(result.expired, true);
    assert.match(result.message, /challenge has expired/i);
});

test("verifyStudentCode handles 429 max attempts reached and cooldown", async () => {
    const mockRequest = async () => fail(429, {
        message: "Too many failed attempts. Verification is locked. Please try again in 30 minute(s)."
    });

    const result = await verifyStudentCode({
        request: mockRequest,
        challengeId: VALID_CHALLENGE_ID,
        code: VALID_CODE
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 429);
    assert.equal(result.cooldown, true);
    assert.match(result.message, /verification is locked/i);
});

test("verifyStudentCode handles 503 service readiness disabled", async () => {
    const mockRequest = async () => fail(503, {
        message: "Student verification service is not ready"
    });

    const result = await verifyStudentCode({
        request: mockRequest,
        challengeId: VALID_CHALLENGE_ID,
        code: VALID_CODE
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.equal(result.notReady, true);
    assert.equal(result.message, "Student verification service is not ready");
});

test("verifyStudentCode handles 403 claimant mismatch", async () => {
    const mockRequest = async () => fail(403, {
        message: "This verification challenge is bound to another user account"
    });

    const result = await verifyStudentCode({
        request: mockRequest,
        challengeId: VALID_CHALLENGE_ID,
        code: VALID_CODE
    });

    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.match(result.message, /bound to another user account/i);
});

test("loadVerificationEligibleUsers loads and sanitizes user accounts", async () => {
    const rawUsers = [
        {
            _id: "507f1f77bcf86cd799439011",
            name: "John Doe",
            email: "john@example.test",
            role: "student",
            password: "hashed-secret",
            disabledAt: null
        },
        {
            _id: "507f1f77bcf86cd799439022",
            name: "Jane Smith",
            email: "jane@example.test",
            role: "student"
        },
        {
            _id: "not-an-objectid",
            name: "Malformed User",
            email: "malformed@example.test"
        }
    ];

    const mockRequest = async (path, options) => {
        assert.equal(path, "/api/users/admin");
        assert.equal(options.authenticated, true);
        return ok(200, {
            message: "Users retrieved successfully",
            users: rawUsers
        });
    };

    const result = await loadVerificationEligibleUsers({ request: mockRequest });

    assert.equal(result.ok, true);
    assert.equal(result.users.length, 2); // malformed ID filtered out
    assert.deepEqual(result.users[0], {
        _id: "507f1f77bcf86cd799439011",
        name: "John Doe",
        email: "john@example.test",
        role: "student"
    });
    // Sanitized: no password or security metadata
    assert.equal("password" in result.users[0], false);
    assert.equal("disabledAt" in result.users[0], false);
});

test("loadVerificationEligibleUsers handles server errors cleanly", async () => {
    const mockRequest = async () => fail(500, { message: "Internal server error" });

    const result = await loadVerificationEligibleUsers({ request: mockRequest });
    assert.equal(result.ok, false);
    assert.deepEqual(result.users, []);
    assert.equal(result.message, "Internal server error");
});

test("isStudentVerified satisfies exact backend invariant and rejects partial evidence", () => {
    // 1. Fully verified: linkedUser, identityVerifiedAt, identityVerifiedBy all present
    const verifiedStudent = {
        _id: VALID_STUDENT_ID,
        name: "Verified Student",
        linkedUser: VALID_USER_ID,
        identityVerifiedAt: "2026-10-29T12:00:00.000Z",
        identityVerifiedBy: "507f1f77bcf86cd799439033"
    };
    assert.equal(isStudentVerified(verifiedStudent), true);

    // 2. Reject linkedUser alone (no verified date or admin issuer)
    assert.equal(isStudentVerified({
        _id: VALID_STUDENT_ID,
        linkedUser: VALID_USER_ID
    }), false);

    // 3. Reject identityVerifiedAt alone (no linked user)
    assert.equal(isStudentVerified({
        _id: VALID_STUDENT_ID,
        identityVerifiedAt: "2026-10-29T12:00:00.000Z"
    }), false);

    // 4. Reject missing identityVerifiedBy
    assert.equal(isStudentVerified({
        _id: VALID_STUDENT_ID,
        linkedUser: VALID_USER_ID,
        identityVerifiedAt: "2026-10-29T12:00:00.000Z"
    }), false);

    // 5. Reject empty, null, or malformed records
    assert.equal(isStudentVerified(null), false);
    assert.equal(isStudentVerified(undefined), false);
    assert.equal(isStudentVerified({}), false);
    assert.equal(isStudentVerified({ linkedUser: "   ", identityVerifiedAt: null, identityVerifiedBy: "" }), false);
});

test("isStudentLinkable correctly identifies unlinked records and blocks already linked/verified", () => {
    // Unlinked student: eligible for verification challenge issuance
    assert.equal(isStudentLinkable({ _id: VALID_STUDENT_ID, name: "Unlinked Student" }), true);

    // Reject if linkedUser is already present
    assert.equal(isStudentLinkable({ _id: VALID_STUDENT_ID, linkedUser: VALID_USER_ID }), false);

    // Reject if identityVerifiedAt is already present
    assert.equal(isStudentLinkable({ _id: VALID_STUDENT_ID, identityVerifiedAt: "2026-10-29" }), false);

    // Reject if identityVerifiedBy is already present
    assert.equal(isStudentLinkable({ _id: VALID_STUDENT_ID, identityVerifiedBy: VALID_USER_ID }), false);

    // Reject invalid student shapes
    assert.equal(isStudentLinkable(null), false);
    assert.equal(isStudentLinkable(undefined), false);
});
