
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Dashboard() {
    const navigate = useNavigate();

    const [user, setUser] = useState(null);
    const [message, setMessage] = useState("");

    useEffect(() => {
        const getProfile = async () => {
            const token = localStorage.getItem("token");

            try {
                const response = await fetch(
                    "http://localhost:3000/api/users/profile",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    localStorage.removeItem("token");
                    navigate("/login");
                    return;
                }

                setUser(data.user);
            } catch (error) {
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
                    <p className="stat-label">YOUR ROLE</p>
                    <h3>
                        {user
                            ? user.role === "admin"
                                ? "Administrator"
                                : "Standard User"
                            : "Loading..."}
                    </h3>
                    <p className="stat-note">
                        Your access level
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
                                <span>Account role</span>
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

                    {user && user.role === "admin" && (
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
