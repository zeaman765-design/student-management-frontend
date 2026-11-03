import { Link, useNavigate } from "react-router-dom";
import { PAGE_PERMISSIONS, canAccessPage } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";

function Navbar() {
    const navigate = useNavigate();
    const { state, permissions } = usePermissions();

    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

    const canViewStudents = canAccessPage({
        state,
        permissions,
        permission: PAGE_PERMISSIONS.students
    });

    return (
        <nav>
            <Link to="/dashboard">Dashboard</Link>

            <Link to="/profile">Profile</Link>

            <Link to="/verify-student">Verify ID</Link>

            {canViewStudents && (
                <Link to="/students">Students</Link>
            )}

            <button onClick={handleLogout}>
                Logout
            </button>
        </nav>
    );
}

export default Navbar;
