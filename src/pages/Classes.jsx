import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { CONTROL_PERMISSIONS, hasPermission } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { LIST_LOAD_STATES, deriveListState } from "./listLoadState";
import { updateClass } from "./classesPageData";
import "./Classes.css";

function Classes() {
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [loadError, setLoadError] = useState("");
    const [yearOptionsError, setYearOptionsError] = useState("");
    const [className, setClassName] = useState("");
    const [academicYears, setAcademicYears] = useState([]);
    const [selectedAcademicYear, setSelectedAcademicYear] = useState("");
    const [saving, setSaving] = useState(false);
    const [editingClass, setEditingClass] = useState(null);
    const [updating, setUpdating] = useState(false);

    const { permissions } = usePermissions();
    const loadState = deriveListState({ loading, error: loadError, items: classes });
    const canCreateClass = hasPermission(permissions, CONTROL_PERMISSIONS.createClass);
    const canUpdateClass = hasPermission(permissions, CONTROL_PERMISSIONS.updateClass);
    const canDeleteClass = hasPermission(permissions, CONTROL_PERMISSIONS.deleteClass);

    const handleDeleteClass = async (classId) => {
        if (updating) return;

        const confirmed = window.confirm(
            "Are you sure you want to delete this class? This action cannot be undone."
        );

        if (!confirmed) return;

        setMessage("");

        try {
            const { response, data } = await apiRequest(`/api/classes/${classId}`, {
                method: "DELETE",
                authenticated: true
            });

            if (!response.ok) {
                setMessage(data.message || "Failed to delete class.");
                return;
            }

            setClasses((previousClasses) =>
                previousClasses.filter(
                    (schoolClass) => schoolClass._id !== classId
                )
            );

            setMessage(data.message || "Class deleted successfully!");
        } catch {
            setMessage("Could not connect to the server.");
        }
    };

    const handleCreateClass = async (event) => {
        event.preventDefault();
        setMessage("");
        setSaving(true);

        try {
            const { response, data } = await apiRequest("/api/classes", {
                method: "POST",
                authenticated: true,
                body: {
                    name: className,
                    academicYear: selectedAcademicYear
                }
            });

            if (!response.ok) {
                setMessage(data.message || "Failed to create class.");
                return;
            }

            setClasses((previousClasses) =>
                [...previousClasses, data].sort((a, b) =>
                    a.name.localeCompare(b.name)
                )
            );

            setClassName("");
            setSelectedAcademicYear("");
            setMessage("Class created successfully!");
        } catch {
            setMessage("Could not connect to the server.");
        } finally {
            setSaving(false);
        }
    };

    const handleStartEdit = (schoolClass) => {
        setMessage("");
        const yearId = typeof schoolClass.academicYear === "object" && schoolClass.academicYear !== null
            ? schoolClass.academicYear._id
            : (schoolClass.academicYear || "");
        setEditingClass({
            _id: schoolClass._id,
            name: schoolClass.name || "",
            academicYear: yearId
        });
    };

    const handleCancelEdit = () => {
        setEditingClass(null);
    };

    const handleUpdateClass = async (event) => {
        event.preventDefault();
        if (!editingClass) return;

        if (!editingClass.name || !editingClass.name.trim()) {
            setMessage("Class name is required.");
            return;
        }

        if (!editingClass.academicYear || !editingClass.academicYear.trim()) {
            setMessage("Academic year selection is required.");
            return;
        }

        setUpdating(true);
        setMessage("");

        const result = await updateClass({
            request: (path, options) => apiRequest(path, { ...options, authenticated: true }),
            classId: editingClass._id,
            data: {
                name: editingClass.name,
                academicYear: editingClass.academicYear
            }
        });

        setUpdating(false);

        if (!result.ok) {
            setMessage(result.message);
            return;
        }

        const updated = result.data;
        setClasses((previousClasses) =>
            previousClasses.map((item) =>
                item._id === updated._id ? updated : item
            ).sort((a, b) => a.name.localeCompare(b.name))
        );

        setEditingClass(null);
        setMessage(result.message || "Class updated successfully!");
    };

    useEffect(() => {
        const getClasses = async () => {
            try {
                const { response, data } = await apiRequest("/api/classes", {
                    authenticated: true
                });

                if (!response.ok) {
                    setLoadError(data.message || "Failed to load classes.");
                    return;
                }

                if (!Array.isArray(data)) {
                    setLoadError("The server returned an invalid classes response.");
                    return;
                }

                setClasses(data);
                setLoadError("");
            } catch {
                setLoadError("Could not connect to the server.");
            } finally {
                setLoading(false);
            }
        };

        getClasses();

        const getAcademicYears = async () => {
            try {
                const { response, data } = await apiRequest("/api/academic-years", {
                    authenticated: true
                });

                if (response.ok && Array.isArray(data)) {
                    setAcademicYears(data);
                    setYearOptionsError("");
                } else {
                    setYearOptionsError(
                        data?.message || "Academic-year options could not be loaded."
                    );
                }
            } catch (error) {
                console.error("Failed to load academic years:", error);
                setYearOptionsError("Academic-year options could not be loaded.");
            }
        };

        getAcademicYears();
    }, []);

    return (
        <div className="classes-page">
            <h1>Classes</h1>
            <p>Manage classes for each academic year.</p>

            {canCreateClass && (
                <form className="classes-form" onSubmit={handleCreateClass}>
                    <div>
                        <label htmlFor="className">Class name</label>
                        <input
                            id="className"
                            type="text"
                            value={className}
                            onChange={(event) => setClassName(event.target.value)}
                            placeholder="e.g. Grade 10"
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="academicYear">Academic year</label>
                        <select
                            id="academicYear"
                            value={selectedAcademicYear}
                            onChange={(event) => setSelectedAcademicYear(event.target.value)}
                            required
                        >
                            <option value="" disabled>
                                Select an academic year
                            </option>
                            {academicYears.map((year) => (
                                <option key={year._id} value={year._id}>
                                    {year.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <button type="submit" disabled={saving || updating}>
                        {saving ? "Saving..." : "Create Class"}
                    </button>
                </form>
            )}

            {canCreateClass && yearOptionsError && (
                <p role="status">{yearOptionsError}</p>
            )}

            {editingClass && canUpdateClass && (
                <form
                    onSubmit={handleUpdateClass}
                    className="edit-class-form"
                    aria-labelledby="edit-class-heading"
                >
                    <div className="edit-form-header">
                        <h2 id="edit-class-heading">Edit Class</h2>
                        <button
                            type="button"
                            className="close-edit-button"
                            onClick={handleCancelEdit}
                            disabled={updating}
                            aria-label="Close edit form"
                        >
                            ×
                        </button>
                    </div>

                    <div className="class-form-fields">
                        <div>
                            <label htmlFor="edit-class-name">Class name</label>
                            <input
                                id="edit-class-name"
                                type="text"
                                value={editingClass.name}
                                onChange={(event) =>
                                    setEditingClass((prev) => ({ ...prev, name: event.target.value }))
                                }
                                placeholder="e.g. Grade 10"
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="edit-academic-year">Academic year</label>
                            <select
                                id="edit-academic-year"
                                value={editingClass.academicYear}
                                onChange={(event) =>
                                    setEditingClass((prev) => ({ ...prev, academicYear: event.target.value }))
                                }
                                required
                            >
                                <option value="" disabled>
                                    Select an academic year
                                </option>
                                {academicYears.map((year) => (
                                    <option key={year._id} value={year._id}>
                                        {year.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="class-form-actions">
                        <button type="submit" disabled={updating}>
                            {updating ? "Saving..." : "Save Changes"}
                        </button>
                        <button
                            type="button"
                            className="cancel-edit-button"
                            onClick={handleCancelEdit}
                            disabled={updating}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {loadState === LIST_LOAD_STATES.LOADING && <p>Loading classes...</p>}

            {loadError && <p role="alert">{loadError}</p>}

            {message && <p role="alert">{message}</p>}

            {loadState === LIST_LOAD_STATES.EMPTY && (
                <p>No classes found. Create your first class soon.</p>
            )}

            {loadState === LIST_LOAD_STATES.READY && classes.length > 0 && (
                <div className="classes-table-wrapper">
                    <table className="classes-table">
                        <thead>
                            <tr>
                                <th>Class Name</th>
                                <th>Academic Year</th>
                                {(canUpdateClass || canDeleteClass) && <th>Actions</th>}
                            </tr>
                        </thead>

                        <tbody>
                            {classes.map((schoolClass) => (
                                <tr key={schoolClass._id}>
                                    <td>{schoolClass.name}</td>
                                    <td>
                                        {schoolClass.academicYear?.name ||
                                            "Unknown academic year"}
                                    </td>
                                    {(canUpdateClass || canDeleteClass) && (
                                        <td>
                                            <div className="classes-actions">
                                                {canUpdateClass && (
                                                    <button
                                                        type="button"
                                                        className="edit-class-button"
                                                        onClick={() => handleStartEdit(schoolClass)}
                                                        disabled={updating}
                                                        aria-label={`Edit ${schoolClass.name}`}
                                                    >
                                                        Edit
                                                    </button>
                                                )}
                                                {canDeleteClass && (
                                                    <button
                                                        type="button"
                                                        className="delete-class-button"
                                                        onClick={() => handleDeleteClass(schoolClass._id)}
                                                        disabled={updating}
                                                        aria-label={`Delete ${schoolClass.name}`}
                                                    >
                                                        Delete
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default Classes;
