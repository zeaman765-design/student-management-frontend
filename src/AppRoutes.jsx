import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import Profile from "./pages/Profile";
import Students from "./pages/Students";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./ProtectedRoute";
import AdminRoute from "./adminRoute";

function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="*" element={<Navigate to="/login" replace />} />

                <Route
                    path="/dashboard"
                    element={
    <ProtectedRoute>
        <MainLayout>
            <Dashboard />
        </MainLayout>
    </ProtectedRoute>
}
                />

                <Route
                    path="/profile"
                    element={
    <ProtectedRoute>
        <MainLayout>
            <Profile />
        </MainLayout>
    </ProtectedRoute>
}
                />
<Route
    path="/students"
   element={
    <AdminRoute>
        <MainLayout>
            <Students />
        </MainLayout>
    </AdminRoute>
}
/>
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;