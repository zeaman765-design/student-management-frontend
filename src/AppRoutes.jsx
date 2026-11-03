import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import Profile from "./pages/Profile";
import Students from "./pages/Students";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./ProtectedRoute";
import AdminRoute from "./adminRoute";
import AcademicYears from "./pages/AcademicYears";
import Classes from "./pages/Classes";
import Sections from "./pages/Sections";
import Users from "./pages/Users";
import StudentVerification from "./pages/StudentVerification";
import { PAGE_PERMISSIONS } from "./auth/permissions";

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
                        <AdminRoute permission={PAGE_PERMISSIONS.students}>
                            <MainLayout>
                                <Students />
                            </MainLayout>
                        </AdminRoute>
                    }
                />

                <Route
                    path="/academic-years"
                    element={
                        <AdminRoute permission={PAGE_PERMISSIONS.academicYears}>
                            <MainLayout>
                                <AcademicYears />
                            </MainLayout>
                        </AdminRoute>
                    }
                />

                <Route
                    path="/classes"
                    element={
                        <AdminRoute permission={PAGE_PERMISSIONS.classes}>
                            <MainLayout>
                                <Classes />
                            </MainLayout>
                        </AdminRoute>
                    }
                />
                <Route
                    path="/sections"
                    element={
                        <AdminRoute permission={PAGE_PERMISSIONS.sections}>
                            <MainLayout>
                                <Sections />
                            </MainLayout>
                        </AdminRoute>
                    }
                />
                <Route
                    path="/users"
                    element={
                        <AdminRoute permission={PAGE_PERMISSIONS.users}>
                            <MainLayout>
                                <Users />
                            </MainLayout>
                        </AdminRoute>
                    }
                />
                <Route
                    path="/verify-student"
                    element={
                        <ProtectedRoute>
                            <MainLayout>
                                <StudentVerification />
                            </MainLayout>
                        </ProtectedRoute>
                    }
                />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;