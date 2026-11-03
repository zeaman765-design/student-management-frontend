import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { formatVerificationExpiry, verifyStudentCode } from "./studentVerificationData";
import "./StudentVerification.css";

function StudentVerification() {
    const [challengeId, setChallengeId] = useState("");
    const [code, setCode] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [alert, setAlert] = useState(null); // { type: "error" | "warning" | "info", message: string }
    const [successResult, setSuccessResult] = useState(null);

    const codeRef = useRef("");

    useEffect(() => {
        codeRef.current = code;
    }, [code]);

    useEffect(() => {
        return () => {
            codeRef.current = "";
            setCode("");
        };
    }, []);

    const handleCodeChange = (e) => {
        // Enforce code constraints: 43 characters max, base64url characters only
        const sanitized = e.target.value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 43);
        setCode(sanitized);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const currentChallengeId = challengeId.trim();
        const currentCode = code.trim();

        if (!currentChallengeId) {
            setAlert({ type: "error", message: "Challenge ID is required." });
            return;
        }

        if (!currentCode || currentCode.length !== 43) {
            setAlert({
                type: "error",
                message: "Verification code must be exactly 43 URL-safe characters."
            });
            return;
        }

        setSubmitting(true);
        setAlert(null);

        // Security: clear input field immediately on submit so it is not retained
        setCode("");

        try {
            const result = await verifyStudentCode({
                request: (path, options) => apiRequest(path, { ...options, authenticated: true }),
                challengeId: currentChallengeId,
                code: currentCode
            });

            if (!result.ok) {
                if (result.notReady) {
                    setAlert({
                        type: "warning",
                        message: "Student verification is currently pending activation or maintenance. Please check back later."
                    });
                } else if (result.expired) {
                    setAlert({
                        type: "error",
                        message: result.message || "This verification challenge has expired. Please contact an administrator."
                    });
                } else if (result.cooldown) {
                    setAlert({
                        type: "warning",
                        message: result.message || "Too many failed attempts. Verification is locked. Please try again later."
                    });
                } else {
                    setAlert({
                        type: "error",
                        message: result.message || "Verification failed. Please check your credentials."
                    });
                }
                return;
            }

            if (result.studentId && typeof result.studentId === "string") {
                try {
                    localStorage.setItem("astu_student_id", result.studentId);
                } catch {
                    // Ignore storage errors in restricted contexts
                }
            }

            setSuccessResult({
                studentId: result.studentId,
                linkedUser: result.linkedUser,
                verifiedAt: result.verifiedAt,
                message: result.message
            });
        } catch {
            setAlert({
                type: "error",
                message: "Could not connect to the server."
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleReset = () => {
        setChallengeId("");
        setCode("");
        setAlert(null);
        setSuccessResult(null);
    };

    return (
        <main className="verification-page">
            <div className="verification-heading">
                <div>
                    <span className="eyebrow">IDENTITY VERIFICATION</span>
                    <h1>Student Verification</h1>
                    <p>
                        Verify and link your student record using the challenge credentials issued by your administrator.
                    </p>
                </div>
            </div>

            <div className="verification-card">
                {successResult ? (
                    <div className="verification-success-card">
                        <div className="verification-success-icon">✓</div>
                        <h2>Identity Verified Successfully!</h2>
                        <p>{successResult.message}</p>

                        <div className="verification-details-table">
                            <div className="verification-details-row">
                                <span className="verification-details-label">Student Record ID</span>
                                <span className="verification-details-value">{successResult.studentId}</span>
                            </div>
                            <div className="verification-details-row">
                                <span className="verification-details-label">Linked Account ID</span>
                                <span className="verification-details-value">{successResult.linkedUser}</span>
                            </div>
                            <div className="verification-details-row">
                                <span className="verification-details-label">Verified At</span>
                                <span className="verification-details-value">{formatVerificationExpiry(successResult.verifiedAt)}</span>
                            </div>
                        </div>

                        <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "24px" }}>
                            <Link to="/profile" className="verification-submit-button" style={{ textDecoration: "none" }}>
                                View Profile
                            </Link>
                            <button
                                type="button"
                                className="verification-submit-button"
                                style={{ background: "#f1f5f9", color: "#334155", border: "1px solid #cbd5e1" }}
                                onClick={handleReset}
                            >
                                Verify Another
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="verification-notice">
                            <span>ℹ</span>
                            <div>
                                <strong>Registered Email Dispatch:</strong> Your verification code was sent directly to your account's registered email address.
                                Your authenticated session securely proves your claimant identity.
                            </div>
                        </div>

                        {alert && (
                            <div className={`verification-alert ${alert.type}`} role="alert">
                                {alert.message}
                            </div>
                        )}

                        <form className="verification-form" onSubmit={handleSubmit} noValidate>
                            <div className="verification-field">
                                <label htmlFor="challengeId">Challenge ID</label>
                                <input
                                    id="challengeId"
                                    type="text"
                                    value={challengeId}
                                    onChange={(e) => setChallengeId(e.target.value)}
                                    placeholder="Enter the Challenge ID provided by your administrator"
                                    required
                                    disabled={submitting}
                                    autoComplete="off"
                                />
                                <span className="field-help">
                                    The challenge identifier issued by the system administrator.
                                </span>
                            </div>

                            <div className="verification-field">
                                <label htmlFor="verificationCode">Verification Code</label>
                                <input
                                    id="verificationCode"
                                    type="text"
                                    value={code}
                                    onChange={handleCodeChange}
                                    placeholder="Enter the 43-character verification code"
                                    required
                                    disabled={submitting}
                                    autoComplete="off"
                                    spellCheck="false"
                                />
                                <span className="field-help">
                                    43-character base64url code sent to your registered email address ({code.length}/43 characters entered).
                                </span>
                            </div>

                            <div style={{ display: "flex", gap: "12px", alignItems: "center", marginTop: "12px" }}>
                                <button
                                    type="submit"
                                    className="verification-submit-button"
                                    disabled={submitting || !challengeId.trim() || code.length !== 43}
                                >
                                    {submitting ? "Verifying..." : "Verify Identity"}
                                </button>
                                <Link
                                    to="/dashboard"
                                    style={{ fontSize: "14px", color: "#64748b", textDecoration: "none" }}
                                >
                                    Cancel
                                </Link>
                            </div>
                        </form>
                    </>
                )}
            </div>
        </main>
    );
}

export default StudentVerification;
