import { NavLink, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { PAGE_PERMISSIONS, canAccessPage, deriveLayoutUserRoleLabel } from "../auth/permissions";
import { permissionSession } from "../auth/permissionStore";
import { usePermissions } from "../hooks/usePermissions";

function MainLayout({ children }) {
    const navigate = useNavigate();
    const { state, permissions } = usePermissions();

    const canView = (permission) => canAccessPage({ state, permissions, permission });
    const userRoleLabel = deriveLayoutUserRoleLabel({ state, permissions });

    // Token email is display-only identity; it is never used for authorization.
    const token = localStorage.getItem("token");
    let userIdentity = "Signed in";

    if (token) {
        try {
            const payload = JSON.parse(atob(token.split(".")[1]));
            if (payload && typeof payload.email === "string" && payload.email) {
                userIdentity = payload.email;
            }
        } catch {
            userIdentity = "Signed in";
        }
    }

    const handleLogout = async () => {
        try {
            const { response } = await apiRequest("/api/auth/logout", {
                method: "POST",
                authenticated: true
            });
            if (!response.ok) {
                // Local logout still completes; the server token may remain valid
                // until expiry because revocation was not confirmed.
            }
        } catch {
            // Network failure: local logout still completes.
        } finally {
            try {
                localStorage.removeItem("astu_student_id");
            } catch {
                // Ignore storage errors in restricted contexts
            }
            permissionSession.logout();
            navigate("/login");
        }
    };

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <div className="brand-icon">S</div>
                    <div>
                        <h2>StudentHub</h2>
                        <p>Management System</p>
                    </div>
                </div>

                <p className="sidebar-section-label">MENU</p>

                <nav className="sidebar-nav">
                    <NavLink
                        to="/dashboard"
                        className={({ isActive }) =>
                            isActive ? "nav-link active" : "nav-link"
                        }
                    >
                        <span>▦</span> Dashboard
                    </NavLink>

                    <NavLink
                        to="/profile"
                        className={({ isActive }) =>
                            isActive ? "nav-link active" : "nav-link"
                        }
                    >
                        <span>♙</span> Profile
                    </NavLink>

                    {canView(PAGE_PERMISSIONS.students) && (
                        <NavLink
                            to="/students"
                            className={({ isActive }) =>
                                isActive ? "nav-link active" : "nav-link"
                            }
                        >
                            <span>♧</span> Students
                        </NavLink>
                    )}

                    {canView(PAGE_PERMISSIONS.academicYears) && (
                        <NavLink
                            to="/academic-years"
                            className={({ isActive }) =>
                                isActive ? "nav-link active" : "nav-link"
                            }
                        >
                            <span>▣</span> Academic Years
                        </NavLink>
                    )}

                    {canView(PAGE_PERMISSIONS.classes) && (
                        <NavLink
                            to="/classes"
                            className={({ isActive }) =>
                                isActive ? "nav-link active" : "nav-link"
                            }
                        >
                            <span>▤</span> Classes
                        </NavLink>
                    )}

                    {canView(PAGE_PERMISSIONS.sections) && (
                        <NavLink
                            to="/sections"
                            className={({ isActive }) =>
                                isActive ? "nav-link active" : "nav-link"
                            }
                        >
                            <span>▧</span> Sections
                        </NavLink>
                    )}

                    {canView(PAGE_PERMISSIONS.users) && (
                        <NavLink
                            to="/users"
                            className={({ isActive }) =>
                                isActive ? "nav-link active" : "nav-link"
                            }
                        >
                            <span>👥</span> Users
                        </NavLink>
                    )}
                </nav>

                <div className="sidebar-bottom">
                    <div className="sidebar-user">
                        <div className="user-avatar">U</div>
                        <div>
                            <strong>{userRoleLabel}</strong>
                            <p>{userIdentity}</p>
                        </div>
                    </div>

                    <button className="logout-button" onClick={handleLogout}>
                        <span>↪</span> Log out
                    </button>
                </div>
            </aside>

            <main className="main-content">
                <header className="topbar">
                    <div>
                        <p className="topbar-label">STUDENT MANAGEMENT</p>
                        <h2>Welcome back 👋</h2>
                    </div>
                    <div className="topbar-status">
                        <span className="status-dot"></span>
                        System Online
                    </div>
                </header>

                <section className="page-content">
                    {children}
                </section>
            </main>
        </div>
    );
}

export default MainLayout;
