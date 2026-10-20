import { Link, Navigate } from "react-router-dom";
import { evaluateRouteAccess } from "./auth/permissions";
import { usePermissions } from "./hooks/usePermissions";

function AdminRoute({ children, permission }) {
    const { state, permissions, retry } = usePermissions();
    const access = evaluateRouteAccess({
        state,
        permissions,
        requiredPermission: permission
    });

    if (access === "checking") {
        return (
            <div className="dashboard-page">
                <div className="message-banner" role="status">
                    Checking permissions…
                </div>
            </div>
        );
    }

    if (access === "unauthenticated") {
        return <Navigate to="/login" replace />;
    }

    if (access === "unavailable") {
        return (
            <div className="dashboard-page">
                <div className="message-banner" role="alert">
                    Your permissions could not be verified. Please try again.
                </div>
                <button type="button" className="primary-button" onClick={retry}>
                    Retry
                </button>
            </div>
        );
    }

    if (access === "denied") {
        return (
            <div className="dashboard-page">
                <h1>Access denied</h1>
                <p>Your account does not have permission to view this page.</p>
                <Link to="/dashboard">Back to dashboard</Link>
            </div>
        );
    }

    return children;
}

export default AdminRoute;
