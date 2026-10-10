
import { useEffect, useState } from "react";

function Profile() {
    const [user, setUser] = useState(null);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const getProfile = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                setMessage("Please log in to view your profile.");
                setLoading(false);
                return;
            }

            try {
                const response = await fetch(
                    "http://localhost:3000/api/users/profile",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    setMessage(data.message || "Unable to load your profile.");
                    return;
                }

                setUser(data.user);
            } catch (error) {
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
                            {user.role || "User"}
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
                                        Account Role
                                    </span>
                                    <strong>{user.role || "User"}</strong>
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
