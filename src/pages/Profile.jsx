import { useEffect, useState } from "react";

function Profile() {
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
                    setMessage(data.message);
                    return;
                }

                setUser(data.user);

            } catch (error) {
                setMessage("Could not connect to the server");
            }
        };

        getProfile();
    }, []);

    return (
        <div>
            <h1>Profile</h1>

            {message && <p>{message}</p>}

            {user && (
                <div>
                    <p>Name: {user.name}</p>
                    <p>Email: {user.email}</p>
                    <p>Role: {user.role}</p>
                </div>
            )}
        </div>
    );
}

export default Profile;