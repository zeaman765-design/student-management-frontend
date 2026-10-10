
import { NavLink, useNavigate } from "react-router-dom";

function MainLayout({ children }) {
    const navigate = useNavigate();

    const token = localStorage.getItem("token");
    let userRole = null;

    if (token) {
        try {
            const payload = JSON.parse(atob(token.split(".")[1]));
            userRole = payload.role;
        } catch (error) {
            userRole = null;
        }
    }

    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/login");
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

                    {userRole === "admin" && (
                        <NavLink
                            to="/students"
                            className={({ isActive }) =>
                                isActive ? "nav-link active" : "nav-link"
                            }
                        >
                            <span>♧</span> Students
                        </NavLink>
                    )}
                </nav>

                <div className="sidebar-bottom">
                    <div className="sidebar-user">
                        <div className="user-avatar">U</div>
                        <div>
                            <strong>{userRole === "admin" ? "Administrator" : "User"}</strong>
                            <p>{userRole || "Member"}</p>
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
