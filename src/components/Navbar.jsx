import { Link, useNavigate } from "react-router-dom";

function Navbar() {
    const navigate = useNavigate();

    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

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

    return (
        <nav>
            <Link to="/dashboard">Dashboard</Link>

            <Link to="/profile">Profile</Link>

            {userRole === "admin" && (
                <Link to="/students">Students</Link>
            )}

            <button onClick={handleLogout}>
                Logout
            </button>
        </nav>
    );
}

export default Navbar;