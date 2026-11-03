import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import {
    PERMISSION_STATES,
    SYSTEM_ADMIN_PERMISSION,
    deriveEffectiveAccessLabel,
    hasPermission
} from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { getStudentById, STUDENT_ID_STORAGE_KEY } from "./studentsPageData";
import "./Profile.css";

function Profile() {
    const { state: permState, permissions } = usePermissions();
    const [user, setUser] = useState(null);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);

    const [studentRecord, setStudentRecord] = useState(null);
    const [studentLoading, setStudentLoading] = useState(false);
    const [studentError, setStudentError] = useState("");

    const accessLabel = deriveEffectiveAccessLabel({ state: permState, permissions });

    const isReady = permState === PERMISSION_STATES.READY;
    const isSystemAdmin = hasPermission(permissions, SYSTEM_ADMIN_PERMISSION);
    const canReadOwnStudent = hasPermission(permissions, "students:read:own");
    const isStudentUser = isReady && canReadOwnStudent && !isSystemAdmin;

    useEffect(() => {
        let active = true;

        const getProfile = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                if (active) {
                    setMessage("Please log in to view your profile.");
                    setLoading(false);
                }
                return;
            }

            try {
                const { response, data } = await apiRequest("/api/users/profile", {
                    authenticated: true
                });

                if (!active) return;

                if (!response.ok) {
                    setMessage(data.message || "Unable to load your profile.");
                    return;
                }

                setUser(data.user);
            } catch {
                if (active) {
                    setMessage("Could not connect to the server.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        getProfile();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!isReady || !user) return undefined;

        if (isSystemAdmin || !canReadOwnStudent) {
            setStudentRecord(null);
            setStudentError("");
            setStudentLoading(false);
            return undefined;
        }

        let active = true;
        let cachedStudentId = null;
        try {
            cachedStudentId = localStorage.getItem(STUDENT_ID_STORAGE_KEY);
        } catch {
            cachedStudentId = null;
        }

        if (!cachedStudentId) {
            setStudentRecord(null);
            setStudentError("");
            setStudentLoading(false);
            return undefined;
        }

        const fetchStudent = async () => {
            setStudentLoading(true);
            setStudentError("");

            const result = await getStudentById({
                request: apiRequest,
                studentId: cachedStudentId
            });

            if (!active) return;

            setStudentLoading(false);

            if (result.ok) {
                setStudentRecord(result.data);
                setStudentError("");
            } else {
                setStudentRecord(null);
                if (result.status === 403 || result.status === 404) {
                    try {
                        localStorage.removeItem(STUDENT_ID_STORAGE_KEY);
                    } catch {
                        // Ignore storage failure
                    }
                }
                setStudentError(result.message || "Unable to load academic record.");
            }
        };

        fetchStudent();
        return () => {
            active = false;
        };
    }, [isReady, user, isSystemAdmin, canReadOwnStudent]);

    const displayName = user?.name || "Student";
    const initials = displayName
        .trim()
        .split(/\s+/)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    return (
        <main className="profile-page">
            <div className="profile-heading">
                <div>
                    <span className="profile-eyebrow">ACCOUNT SETTINGS</span>
                    <h1>My Profile</h1>
                    <p>View your personal information and account details.</p>
                </div>
                <span className="profile-heading-icon">👤</span>
            </div>

            {loading && (
                <div className="profile-state">
                    <div className="profile-spinner"></div>
                    <p>Loading your profile...</p>
                </div>
            )}

            {!loading && message && (
                <div className="profile-alert">
                    <span>!</span>
                    <p>{message}</p>
                </div>
            )}

            {!loading && user && (
                <>
                    <section className="profile-hero">
                        <div className="profile-avatar">{initials}</div>
                        <div className="profile-hero-info">
                            <span className="profile-eyebrow">
                                ACCOUNT OVERVIEW
                            </span>
                            <h2>{displayName}</h2>
                            <p>{user.email}</p>
                            <span className="profile-status">
                                <span className="profile-status-dot"></span>
                                Account active
                            </span>
                        </div>
                        <div className="profile-role-badge">
                            {accessLabel}
                        </div>
                    </section>

                    <section className="profile-details-card">
                        <div className="profile-section-heading">
                            <div>
                                <h2>Personal Information</h2>
                                <p>Your registered account information.</p>
                            </div>
                            <span className="profile-lock">🔒</span>
                        </div>

                        <div className="profile-details-grid">
                            <div className="profile-detail">
                                <span className="profile-detail-icon">👤</span>
                                <div>
                                    <span className="profile-detail-label">
                                        Full Name
                                    </span>
                                    <strong>{user.name || "Not provided"}</strong>
                                </div>
                            </div>

                            <div className="profile-detail">
                                <span className="profile-detail-icon">✉️</span>
                                <div>
                                    <span className="profile-detail-label">
                                        Email Address
                                    </span>
                                    <strong>{user.email || "Not provided"}</strong>
                                </div>
                            </div>

                            <div className="profile-detail">
                                <span className="profile-detail-icon">🛡️</span>
                                <div>
                                    <span className="profile-detail-label">
                                        Effective Access
                                    </span>
                                    <strong>{accessLabel}</strong>
                                </div>
                            </div>

                            <div className="profile-detail">
                                <span className="profile-detail-icon">🏷️</span>
                                <div>
                                    <span className="profile-detail-label">
                                        Account Label (Legacy)
                                    </span>
                                    <strong>{user.role || "user"}</strong>
                                </div>
                            </div>

                            <div className="profile-detail">
                                <span className="profile-detail-icon">✓</span>
                                <div>
                                    <span className="profile-detail-label">
                                        Account Status
                                    </span>
                                    <strong className="profile-verified">
                                        Information loaded
                                    </strong>
                                </div>
                            </div>
                        </div>
                    </section>

                    {isStudentUser && (
                        <section
                            className="profile-details-card academic-record-card"
                            aria-labelledby="academic-info-heading"
                        >
                            <div className="profile-section-heading">
                                <div>
                                    <h2 id="academic-info-heading">Academic Information</h2>
                                    <p>Your official academic and enrollment record.</p>
                                </div>
                                <span className="profile-lock">🎓</span>
                            </div>

                            {studentLoading && (
                                <div className="profile-state">
                                    <div className="profile-spinner"></div>
                                    <p>Loading academic record...</p>
                                </div>
                            )}

                            {!studentLoading && studentError && (
                                <div className="profile-alert profile-academic-alert" role="alert">
                                    <span>!</span>
                                    <p>{studentError}</p>
                                </div>
                            )}

                            {!studentLoading && !studentError && studentRecord && (
                                <div className="profile-details-grid">
                                    <div className="profile-detail">
                                        <span className="profile-detail-icon">🆔</span>
                                        <div>
                                            <span className="profile-detail-label">
                                                Student Number
                                            </span>
                                            <strong>{studentRecord.studentNumber || "Not assigned"}</strong>
                                        </div>
                                    </div>

                                    <div className="profile-detail">
                                        <span className="profile-detail-icon">🏛️</span>
                                        <div>
                                            <span className="profile-detail-label">
                                                Department
                                            </span>
                                            <strong>{studentRecord.department || "Not provided"}</strong>
                                        </div>
                                    </div>

                                    <div className="profile-detail">
                                        <span className="profile-detail-icon">📅</span>
                                        <div>
                                            <span className="profile-detail-label">
                                                Year of Study
                                            </span>
                                            <strong>{studentRecord.year ? `Year ${studentRecord.year}` : "Not provided"}</strong>
                                        </div>
                                    </div>

                                    <div className="profile-detail">
                                        <span className="profile-detail-icon">🏫</span>
                                        <div>
                                            <span className="profile-detail-label">
                                                Class
                                            </span>
                                            <strong>{studentRecord.class?.name || "Unassigned"}</strong>
                                        </div>
                                    </div>

                                    <div className="profile-detail">
                                        <span className="profile-detail-icon">👥</span>
                                        <div>
                                            <span className="profile-detail-label">
                                                Section
                                            </span>
                                            <strong>{studentRecord.section?.name || "Unassigned"}</strong>
                                        </div>
                                    </div>

                                    <div className="profile-detail">
                                        <span className="profile-detail-icon">✓</span>
                                        <div>
                                            <span className="profile-detail-label">
                                                Record Status
                                            </span>
                                            <strong className="profile-verified">
                                                {studentRecord.identityVerifiedAt ? "Verified Student Record" : "Unverified"}
                                            </strong>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {!studentLoading && !studentError && !studentRecord && (
                                <p className="profile-no-record-note">
                                    Your student identity is verified, but your student record identifier is not cached in this browser session.
                                </p>
                            )}
                        </section>
                    )}

                    {!isSystemAdmin && !isStudentUser && (
                        <div className="profile-security-note">
                            <span>🔐</span>
                            <div>
                                <strong>Student Identity Verification</strong>
                                <p>
                                    Link your account to your student record:{" "}
                                    <Link to="/verify-student" style={{ color: "#2563eb", fontWeight: 600 }}>
                                        Verify identity →
                                    </Link>
                                </p>
                            </div>
                        </div>
                    )}
                </>
            )}
        </main>
    );
}

export default Profile;
