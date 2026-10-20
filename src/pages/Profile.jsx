
import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { deriveEffectiveAccessLabel } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";

function Profile() {
    const { state: permState, permissions } = usePermissions();
    const [user, setUser] = useState(null);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);

    const accessLabel = deriveEffectiveAccessLabel({ state: permState, permissions });

    useEffect(() => {
        const getProfile = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                setMessage("Please log in to view your profile.");
                setLoading(false);
                return;
            }

            try {
                const { response, data } = await apiRequest("/api/users/profile", {
                    authenticated: true
                });

                if (!response.ok) {
                    setMessage(data.message || "Unable to load your profile.");
                    return;
                }

                setUser(data.user);
            } catch {
                setMessage("Could not connect to the server.");
            } finally {
                setLoading(false);
            }
        };

        getProfile();
    }, []);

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

                    <div className="profile-security-note">
                        <span>🔐</span>
                        <div>
                            <strong>Your account, your information</strong>
                            <p>
                                Your profile details are retrieved securely
                                using your login token.
                            </p>
                        </div>
                    </div>
                </>
            )}
        </main>
    );
}

export default Profile;
