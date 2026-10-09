import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";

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

    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

    return (
        <div>
             <Navbar />
            <h1>Dashboard</h1>
           

            {message && <p>{message}</p>}

            {user && (
                <div>
                    <p>Name: {user.name}</p>
                    <p>Email: {user.email}</p>
                    <p>Role: {user.role}</p>
                </div>
            )}

            <button onClick={handleLogout}>
                Logout
            </button>
        </div>
    );
}

export default Dashboard;