import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { LIST_LOAD_STATES, deriveListState } from "./listLoadState";
import { loadUsersPageData } from "./usersPageData";
import "./Users.css";

function Users() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const loadState = deriveListState({ loading, error: loadError, items: users });

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        setLoadError("");

        const result = await loadUsersPageData({
            request: (path) => apiRequest(path, { authenticated: true })
        });

        if (result.error) {
            setLoadError(result.error);
        } else {
            setUsers(result.users);
            setLoadError("");
        }

        setLoading(false);
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    return (
        <div className="users-page">
            <div className="users-heading">
                <div>
                    <p className="eyebrow">ADMINISTRATION</p>
                    <h1>User Management</h1>
                    <p className="subtitle">
                        View registered user accounts and legacy role labels.
                    </p>
                </div>
                <button
                    type="button"
                    className="refresh-button"
                    onClick={fetchUsers}
                    disabled={loading}
                    aria-label="Refresh user list"
                >
                    ↻ Refresh
                </button>
            </div>

            <div className="users-notice-banner" role="note">
                <span className="notice-icon">ℹ️</span>
                <div>
                    <strong>Legacy role label note:</strong>
                    <p>
                        The "Account Label (Legacy)" is a historical account flag and does not grant RBAC permissions.
                        Effective privileges are determined strictly by assigned canonical permissions.
                    </p>
                </div>
            </div>

            {loadState === LIST_LOAD_STATES.LOADING && (
                <div className="users-state-box" role="status">
                    <div className="users-spinner"></div>
                    <p>Loading users…</p>
                </div>
            )}

            {loadState === LIST_LOAD_STATES.ERROR && (
                <div className="users-state-box error-box" role="alert">
                    <p>{loadError}</p>
                    <button type="button" className="retry-button" onClick={fetchUsers}>
                        Try again
                    </button>
                </div>
            )}

            {loadState === LIST_LOAD_STATES.EMPTY && (
                <div className="users-state-box empty-box">
                    <h2>No users found</h2>
                    <p>No user records were returned by the system.</p>
                </div>
            )}

            {loadState === LIST_LOAD_STATES.READY && (
                <div className="users-table-container">
                    <p className="users-count">Total registered accounts: {users.length}</p>
                    <table className="users-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Account Label (Legacy)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((user) => (
                                <tr key={user._id || user.email}>
                                    <td className="user-name-cell">{user.name}</td>
                                    <td className="user-email-cell">{user.email}</td>
                                    <td>
                                        <span className="legacy-role-badge">
                                            {user.role || "user"}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default Users;
