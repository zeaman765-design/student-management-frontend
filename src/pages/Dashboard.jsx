
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { PAGE_PERMISSIONS, canAccessPage, deriveEffectiveAccessLabel } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";

function Dashboard() {
    const navigate = useNavigate();
    const { state, permissions } = usePermissions();
    const canManageStudents = canAccessPage({
        state,
        permissions,
        permission: PAGE_PERMISSIONS.students
    });

    const [user, setUser] = useState(null);
    const [message, setMessage] = useState("");

    useEffect(() => {
        const getProfile = async () => {
            try {
                const { response, data } = await apiRequest("/api/users/profile", {
                    authenticated: true
                });

                if (!response.ok) {
                    if (response.status !== 401) {
                        setMessage(data.message || "Unable to load your profile.");
                    }
                    return;
                }

                setUser(data.user);
            } catch {
                setMessage("Could not connect to the server");
            }
        };

        getProfile();
    }, [navigate]);

    return (
        <div className="dashboard-page">
            <div className="dashboard-heading">
                <div>
                    <p className="eyebrow">OVERVIEW</p>
                    <h1>Dashboard</h1>
                    <p className="dashboard-subtitle">
                        Here's what's happening with your account today.
                    </p>
                </div>

                <div className="date-badge">
                    <span>●</span> Management Portal
                </div>
            </div>

            {message && (
                <div className="message-banner">
                    {message}
                </div>
            )}

            <div className="welcome-card">
                <div>
                    <p className="welcome-label">WELCOME BACK</p>
                    <h2>{user ? user.name : "Loading your profile..."}</h2>
                    <p>
                        Your student management workspace is ready.
                    </p>
                </div>

                <div className="welcome-decoration">S</div>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon blue">♙</div>
                    <p className="stat-label">ACCOUNT NAME</p>
                    <h3>{user ? user.name : "Loading..."}</h3>
                    <p className="stat-note">Your registered name</p>
                </div>

                <div className="stat-card">
                    <div className="stat-icon purple">@</div>
                    <p className="stat-label">EMAIL ADDRESS</p>
                    <h3 className="email-value">
                        {user ? user.email : "Loading..."}
                    </h3>
                    <p className="stat-note">Your account email</p>
                </div>

                <div className="stat-card">
                    <div className="stat-icon green">✓</div>
                    <p className="stat-label">ACCOUNT STATUS</p>
                    <h3>{user ? "Active" : "Checking..."}</h3>
                    <p className="stat-note">Profile connection</p>
                </div>

                <div className="stat-card">
                    <div className="stat-icon orange">♧</div>
                    <p className="stat-label">EFFECTIVE ACCESS</p>
                    <h3>
                        {deriveEffectiveAccessLabel({ state, permissions })}
                    </h3>
                    <p className="stat-note">
                        Account Label (Legacy): {user?.role || "user"}
                    </p>
                </div>
            </div>

            <div className="dashboard-bottom-grid">
                <section className="dashboard-panel">
                    <div className="panel-heading">
                        <div>
                            <h2>Account Information</h2>
                            <p>Your profile details</p>
                        </div>
                        <span className="panel-symbol">◎</span>
                    </div>

                    {user ? (
                        <div className="account-details">
                            <div className="detail-row">
                                <span>Full name</span>
                                <strong>{user.name}</strong>
                            </div>

                            <div className="detail-row">
                                <span>Email address</span>
                                <strong>{user.email}</strong>
                            </div>

                            <div className="detail-row">
                                <span>Effective access</span>
                                <strong>
                                    {deriveEffectiveAccessLabel({ state, permissions })}
                                </strong>
                            </div>

                            <div className="detail-row">
                                <span>Account label (legacy)</span>
                                <strong className="role-badge">
                                    {user.role}
                                </strong>
                            </div>
                        </div>
                    ) : (
                        <p className="empty-note">
                            Your account information will appear here.
                        </p>
                    )}

                    <button
                        className="primary-button"
                        onClick={() => navigate("/profile")}
                    >
                        View Full Profile →
                    </button>
                </section>

                <section className="dashboard-panel">
                    <div className="panel-heading">
                        <div>
                            <h2>Quick Access</h2>
                            <p>Navigate your workspace</p>
                        </div>
                        <span className="panel-symbol">↗</span>
                    </div>

                    <button
                        className="quick-link"
                        onClick={() => navigate("/profile")}
                    >
                        <span className="quick-link-icon">♙</span>
                        <span>
                            <strong>My Profile</strong>
                            <small>View your personal information</small>
                        </span>
                        <span className="quick-arrow">→</span>
                    </button>

                    {canManageStudents && (
                        <button
                            className="quick-link"
                            onClick={() => navigate("/students")}
                        >
                            <span className="quick-link-icon students-icon">
                                ♧
                            </span>
                            <span>
                                <strong>Manage Students</strong>
                                <small>Create, edit, and search students</small>
                            </span>
                            <span className="quick-arrow">→</span>
                        </button>
                    )}

                    <button
                        className="quick-link"
                        onClick={() => navigate("/verify-student")}
                    >
                        <span className="quick-link-icon">✓</span>
                        <span>
                            <strong>Verify Identity</strong>
                            <small>Submit verification challenge code</small>
                        </span>
                        <span className="quick-arrow">→</span>
                    </button>

                    <div className="system-status">
                        <span className="status-indicator"></span>
                        <span>
                            <strong>Workspace ready</strong>
                            <small>
                                Your dashboard has loaded successfully.
                            </small>
                        </span>
                    </div>
                </section>
            </div>

            <footer className="dashboard-footer">
                StudentHub · Student Management System
            </footer>
        </div>
    );
}

export default Dashboard;
