
import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";

function Register() {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");

    const handleRegister = async (e) => {
        e.preventDefault();
        setMessage("Creating account...");

        try {
            const { response, data } = await apiRequest("/api/auth/register", {
                method: "POST",
                body: {
                    name,
                    email,
                    password
                }
            });

            if (!response.ok) {
                setMessage(data.message);
                return;
            }

            setMessage("Registration successful!");
        } catch {
            setMessage("Could not connect to the server");
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-showcase">
                <div className="auth-brand">
                    <div className="auth-brand-icon">S</div>
                    <span>StudentHub</span>
                </div>

                <div className="auth-showcase-content">
                    <span className="auth-tag">YOUR CAMPUS WORKSPACE</span>
                    <h1>Start your journey with StudentHub.</h1>
                    <p>
                        Create your account to access your personal
                        workspace and keep your information organized.
                    </p>

                    <div className="auth-feature">
                        <span>✓</span>
                        <div>
                            <strong>Quick account setup</strong>
                            <p>Register with your name, email, and password.</p>
                        </div>
                    </div>

                    <div className="auth-feature">
                        <span>✓</span>
                        <div>
                            <strong>Your own workspace</strong>
                            <p>Access features according to your account role.</p>
                        </div>
                    </div>
                </div>

                <p className="auth-copyright">
                    © StudentHub · Student Management System
                </p>
            </div>

            <div className="auth-form-side">
                <div className="auth-card">
                    <div className="auth-mobile-brand">
                        <div className="auth-brand-icon">S</div>
                        <span>StudentHub</span>
                    </div>

                    <div className="auth-heading">
                        <span className="auth-small-label">GET STARTED</span>
                        <h2>Create your account</h2>
                        <p>
                            Fill in your details below to join StudentHub.
                        </p>
                    </div>

                    <form onSubmit={handleRegister} className="auth-form">
                        <div className="auth-field">
                            <label htmlFor="register-name">Full name</label>
                            <input
                                id="register-name"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Enter your full name"
                                autoComplete="name"
                                required
                            />
                        </div>

                        <div className="auth-field">
                            <label htmlFor="register-email">Email address</label>
                            <input
                                id="register-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="auth-field">
                            <label htmlFor="register-password">Password</label>
                            <input
                                id="register-password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Create a password"
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        {message && (
                            <div
                                className={`auth-message ${
                                    message === "Creating account..."
                                        ? "auth-message-loading"
                                        : message === "Registration successful!"
                                        ? "auth-message-success"
                                        : "auth-message-error"
                                }`}
                                role="status"
                            >
                                {message}
                            </div>
                        )}

                        {message === "Registration successful!" ? (
                            <Link
                                to="/login"
                                className="auth-submit auth-submit-link"
                                aria-label="Go to login page"
                            >
                                <span>Proceed to Login</span>
                                <span aria-hidden="true">→</span>
                            </Link>
                        ) : (
                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={message === "Creating account..."}
                            >
                                {message === "Creating account..."
                                    ? "Creating account..."
                                    : "Create account"}
                                <span>→</span>
                            </button>
                        )}
                    </form>

                    <div className="auth-divider">
                        <span>ALREADY A MEMBER?</span>
                    </div>

                    <p className="auth-switch">
                        Already have an account?{" "}
                        <Link to="/login">Sign in</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default Register;
