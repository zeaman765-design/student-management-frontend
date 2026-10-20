import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { CONTROL_PERMISSIONS, hasPermission } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { LIST_LOAD_STATES, deriveListState } from "./listLoadState";
import { deleteUserAccount, loadUsersPageData } from "./usersPageData";
import "./Users.css";

function Users() {
    const [users, setUsers] = useState([]);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [actionError, setActionError] = useState("");
    const [deletingId, setDeletingId] = useState(null);

    const { permissions } = usePermissions();
    const canDeleteUser = hasPermission(permissions, CONTROL_PERMISSIONS.deleteUser);
    const loadState = deriveListState({ loading, error: loadError, items: users });

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        setLoadError("");

        const result = await loadUsersPageData({
            request: (path, options) => apiRequest(path, { ...options, authenticated: true })
        });

        if (result.error) {
            setLoadError(result.error);
        } else {
            setUsers(result.users);
            setCurrentUserId(result.currentUserId || null);
            setLoadError("");
        }

        setLoading(false);
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleDeleteUser = async (user) => {
        if (!user || !user._id) return;

        // Prevent self-deletion before sending any request
        if (currentUserId && user._id === currentUserId) {
            setActionError("You cannot delete your own account.");
            setActionMessage("");
            return;
        }

        // Prevent duplicate requests while an operation is in flight
        if (deletingId) return;

        const confirmed = window.confirm(
            `Are you sure you want to delete user "${user.name}" (${user.email})? This action cannot be undone.`
        );
        if (!confirmed) return;

        setDeletingId(user._id);
        setActionMessage("");
        setActionError("");

        const result = await deleteUserAccount({
            request: (path, options) => apiRequest(path, { ...options, authenticated: true }),
            userId: user._id
        });

        if (result.ok) {
            setUsers((previous) => previous.filter((u) => u._id !== user._id));
            setActionMessage(result.message || "User deleted successfully.");
            setActionError("");
        } else {
            setActionError(result.message || "Failed to delete user.");
            setActionMessage("");
        }

        setDeletingId(null);
    };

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
                    disabled={loading || Boolean(deletingId)}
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

            {actionMessage && (
                <div className="users-alert users-alert-success" role="status">
                    <span>✓</span> {actionMessage}
                </div>
            )}

            {actionError && (
                <div className="users-alert users-alert-error" role="alert">
                    <span>!</span> {actionError}
                </div>
            )}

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
                                {canDeleteUser && <th>Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((user) => {
                                const isSelf = Boolean(currentUserId && user._id === currentUserId);
                                const isDeleting = deletingId === user._id;

                                return (
                                    <tr key={user._id || user.email}>
                                        <td className="user-name-cell">{user.name}</td>
                                        <td className="user-email-cell">{user.email}</td>
                                        <td>
                                            <span className="legacy-role-badge">
                                                {user.role || "user"}
                                            </span>
                                        </td>
                                        {canDeleteUser && (
                                            <td className="user-actions-cell">
                                                {isSelf ? (
                                                    <span
                                                        className="self-user-label"
                                                        title="You cannot delete your own account"
                                                    >
                                                        Current Account (Protected)
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="delete-user-button"
                                                        onClick={() => handleDeleteUser(user)}
                                                        disabled={isDeleting || Boolean(deletingId)}
                                                        title={`Delete user ${user.name}`}
                                                    >
                                                        {isDeleting ? "Deleting…" : "Delete"}
                                                    </button>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default Users;
