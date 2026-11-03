
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { permissionSession } from "../auth/permissionStore";

function Login() {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");

    const handleLogin = async (e) => {
        e.preventDefault();
        setMessage("Logging in...");

        try {
            const { response, data } = await apiRequest("/api/auth/login", {
                method: "POST",
                body: { email, password }
            });

            if (!response.ok) {
                setMessage(data.message);
                return;
            }

            try {
                localStorage.removeItem("astu_student_id");
            } catch {
                // Ignore storage errors in restricted contexts
            }
            permissionSession.completeLogin(data.token);
            setMessage("Login successful!");
            navigate("/dashboard");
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
                    <span className="auth-tag">STUDENT MANAGEMENT SYSTEM</span>
                    <h1>Manage your campus life, all in one place.</h1>
                    <p>
                        A smarter way to organize student information,
                        manage records, and keep everything connected.
                    </p>

                    <div className="auth-feature">
                        <span>✓</span>
                        <div>
                            <strong>Organized student records</strong>
                            <p>Keep important information in one workspace.</p>
                        </div>
                    </div>

                    <div className="auth-feature">
                        <span>✓</span>
                        <div>
                            <strong>Simple, secure access</strong>
                            <p>Your account determines what you can manage.</p>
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
                        <span className="auth-small-label">WELCOME BACK</span>
                        <h2>Sign in to your account</h2>
                        <p>Enter your details to continue to your workspace.</p>
                    </div>

                    <form onSubmit={handleLogin} className="auth-form">
                        <div className="auth-field">
                            <label htmlFor="login-email">Email address</label>
                            <input
                                id="login-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="auth-field">
                            <label htmlFor="login-password">Password</label>
                            <input
                                id="login-password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                autoComplete="current-password"
                                required
                            />
                        </div>

                        {message && (
                            <div
                                className={`auth-message ${
                                    message === "Logging in..."
                                        ? "auth-message-loading"
                                        : message === "Login successful!"
                                        ? "auth-message-success"
                                        : "auth-message-error"
                                }`}
                                role="status"
                            >
                                {message}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="auth-submit"
                            disabled={message === "Logging in..."}
                        >
                            {message === "Logging in..."
                                ? "Signing in..."
                                : "Sign in to your account"}
                            <span>→</span>
                        </button>
                    </form>

                    <div className="auth-divider">
                        <span>NEW TO STUDENTHUB?</span>
                    </div>

                    <p className="auth-switch">
                        Don't have an account?{" "}
                        <Link to="/register">Create an account</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default Login;
