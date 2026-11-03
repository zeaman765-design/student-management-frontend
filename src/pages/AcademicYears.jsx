import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { CONTROL_PERMISSIONS, hasPermission } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { LIST_LOAD_STATES, deriveListState } from "./listLoadState";
import { createAcademicYear, deleteAcademicYear, updateAcademicYear } from "./academicYearsPageData";
import "./AcademicYears.css";

const formatDateForInput = (dateVal) => {
    if (!dateVal) return "";
    if (typeof dateVal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
        return dateVal;
    }
    try {
        const d = new Date(dateVal);
        if (!Number.isNaN(d.getTime())) {
            return d.toISOString().slice(0, 10);
        }
    } catch {
        // fallback
    }
    return "";
};

function AcademicYears() {
    const [academicYears, setAcademicYears] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [loadError, setLoadError] = useState("");
    const [name, setName] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [isCurrent, setIsCurrent] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [editingYear, setEditingYear] = useState(null);
    const [updating, setUpdating] = useState(false);

    const { permissions } = usePermissions();
    const loadState = deriveListState({ loading, error: loadError, items: academicYears });
    const canCreateAcademicYear = hasPermission(permissions, CONTROL_PERMISSIONS.createAcademicYear);
    const canUpdateAcademicYear = hasPermission(permissions, CONTROL_PERMISSIONS.updateAcademicYear);
    const canDeleteAcademicYear = hasPermission(permissions, CONTROL_PERMISSIONS.deleteAcademicYear);

    const handleCreateAcademicYear = async (event) => {
        event.preventDefault();
        setMessage("");

        if (startDate >= endDate) {
            setMessage("End date must be after start date.");
            return;
        }

        setSaving(true);

        try {
            const result = await createAcademicYear({
                request: apiRequest,
                data: {
                    name,
                    startDate,
                    endDate,
                    isCurrent
                }
            });

            if (!result.ok) {
                setMessage(result.message || "Failed to create academic year.");
                return;
            }

            const data = result.data;
            setAcademicYears((previousYears) => {
                const updatedYears = isCurrent
                    ? previousYears.map((year) => ({
                          ...year,
                          isCurrent: false
                      }))
                    : previousYears;

                return [...updatedYears, data];
            });

            setName("");
            setStartDate("");
            setEndDate("");
            setIsCurrent(false);
            setMessage(result.message || "Academic year created successfully.");
        } catch {
            setMessage("Could not connect to the server.");
        } finally {
            setSaving(false);
        }
    };

    const handleStartEdit = (year) => {
        setMessage("");
        setEditingYear({
            _id: year._id,
            name: year.name || "",
            startDate: formatDateForInput(year.startDate),
            endDate: formatDateForInput(year.endDate),
            isCurrent: Boolean(year.isCurrent)
        });
    };

    const handleCancelEdit = () => {
        setEditingYear(null);
    };

    const handleUpdateAcademicYear = async (event) => {
        event.preventDefault();
        if (!editingYear) return;

        if (editingYear.startDate >= editingYear.endDate) {
            setMessage("End date must be after start date.");
            return;
        }

        setUpdating(true);
        setMessage("");

        const result = await updateAcademicYear({
            request: apiRequest,
            yearId: editingYear._id,
            data: {
                name: editingYear.name,
                startDate: editingYear.startDate,
                endDate: editingYear.endDate,
                isCurrent: editingYear.isCurrent
            }
        });

        setUpdating(false);

        if (!result.ok) {
            setMessage(result.message);
            return;
        }

        const updated = result.data;
        setAcademicYears((previousYears) =>
            previousYears.map((year) => {
                if (year._id === updated._id) {
                    return updated;
                }
                if (updated.isCurrent) {
                    return { ...year, isCurrent: false };
                }
                return year;
            })
        );

        setEditingYear(null);
        setMessage(result.message || "Academic year updated successfully.");
    };

    const handleRequestDelete = (year) => {
        if (!year || deletingId !== null || updating || saving) return;
        setMessage("");

        if (year.isCurrent) {
            setMessage("The current academic year cannot be deleted. Select a replacement first.");
            return;
        }

        setConfirmDelete(year);
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null || updating || saving || !canDeleteAcademicYear) return;
        const year = confirmDelete;
        setDeletingId(year._id);
        setMessage("");

        try {
            const result = await deleteAcademicYear({
                request: apiRequest,
                yearId: year._id
            });

            if (!result.ok) {
                setMessage(result.message || "Failed to delete academic year.");
                setConfirmDelete(null);
                return;
            }

            setAcademicYears((previous) =>
                previous.filter((y) => y._id !== year._id)
            );
            setMessage(result.message || "Academic year deleted successfully.");
            setConfirmDelete(null);
        } catch {
            setMessage("Could not connect to the server.");
            setConfirmDelete(null);
        } finally {
            setDeletingId(null);
        }
    };

    const handleCancelDelete = () => {
        if (deletingId !== null) return;
        setConfirmDelete(null);
    };

    useEffect(() => {
        if (!confirmDelete) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                if (deletingId !== null) return;
                setConfirmDelete(null);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [confirmDelete, deletingId]);

    useEffect(() => {
        const getAcademicYears = async () => {
            try {
                const { response, data } = await apiRequest("/api/academic-years", {
                    authenticated: true
                });

                if (!response.ok) {
                    setLoadError(
                        data.message || "Failed to load academic years."
                    );
                    return;
                }

                if (!Array.isArray(data)) {
                    setLoadError("The server returned an invalid academic years response.");
                    return;
                }

                setAcademicYears(data);
                setLoadError("");
            } catch {
                setLoadError("Could not connect to the server.");
            } finally {
                setLoading(false);
            }
        };

        getAcademicYears();
    }, []);

    return (
        <div className="academic-years-page">
            <div className="academic-years-heading">
                <div>
                    <p>MANAGEMENT</p>
                    <h1>Academic Years</h1>
                    <p>Manage your school's academic sessions.</p>
                </div>
            </div>

            {loadError && (
                <div role="alert">
                    {loadError}
                </div>
            )}

            {message && (
                <div role="alert">
                    {message}
                </div>
            )}

            {confirmDelete && (
                <div
                    className="academic-years-confirm-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="academic-years-confirm-heading"
                    aria-describedby="academic-years-confirm-desc"
                >
                    <div className="academic-years-confirm-dialog">
                        <h2 id="academic-years-confirm-heading">Delete Academic Year</h2>
                        <p id="academic-years-confirm-desc">
                            Are you sure you want to delete <strong>{confirmDelete.name}</strong>?
                            This action cannot be undone.
                        </p>
                        <div className="academic-years-confirm-actions">
                            <button
                                type="button"
                                className="academic-years-confirm-delete-button"
                                onClick={handleConfirmDelete}
                                disabled={deletingId !== null}
                            >
                                {deletingId === confirmDelete._id ? "Deleting…" : "Delete"}
                            </button>
                            <button
                                type="button"
                                className="academic-years-confirm-cancel-button"
                                onClick={handleCancelDelete}
                                disabled={deletingId !== null}
                                autoFocus
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {canCreateAcademicYear && (
                <form onSubmit={handleCreateAcademicYear} aria-labelledby="create-academic-year-heading">
                    <h2 id="create-academic-year-heading">Create Academic Year</h2>

                    <label htmlFor="academic-year-name">Academic Year Name</label>
                    <input
                        id="academic-year-name"
                        type="text"
                        placeholder="e.g. 2028/2029"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                    />

                    <label htmlFor="academic-year-start">Start Date</label>
                    <input
                        id="academic-year-start"
                        type="date"
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        required
                    />

                    <label htmlFor="academic-year-end">End Date</label>
                    <input
                        id="academic-year-end"
                        type="date"
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        required
                    />

                    <label>
                        <input
                            type="checkbox"
                            checked={isCurrent}
                            onChange={(event) => setIsCurrent(event.target.checked)}
                        />
                        Set as current academic year
                    </label>

                    <button type="submit" disabled={saving || updating || deletingId !== null}>
                        {saving ? "Saving..." : "Create Academic Year"}
                    </button>
                </form>
            )}

            {editingYear && canUpdateAcademicYear && (
                <form
                    onSubmit={handleUpdateAcademicYear}
                    className="edit-academic-year-form"
                    aria-labelledby="edit-academic-year-heading"
                >
                    <div className="edit-form-header">
                        <h2 id="edit-academic-year-heading">Edit Academic Year</h2>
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

                    <label htmlFor="edit-academic-year-name">Academic Year Name</label>
                    <input
                        id="edit-academic-year-name"
                        type="text"
                        placeholder="e.g. 2028/2029"
                        value={editingYear.name}
                        onChange={(event) =>
                            setEditingYear((prev) => ({ ...prev, name: event.target.value }))
                        }
                        required
                    />

                    <label htmlFor="edit-academic-year-start">Start Date</label>
                    <input
                        id="edit-academic-year-start"
                        type="date"
                        value={editingYear.startDate}
                        onChange={(event) =>
                            setEditingYear((prev) => ({ ...prev, startDate: event.target.value }))
                        }
                        required
                    />

                    <label htmlFor="edit-academic-year-end">End Date</label>
                    <input
                        id="edit-academic-year-end"
                        type="date"
                        value={editingYear.endDate}
                        onChange={(event) =>
                            setEditingYear((prev) => ({ ...prev, endDate: event.target.value }))
                        }
                        required
                    />

                    <label>
                        <input
                            type="checkbox"
                            checked={editingYear.isCurrent}
                            onChange={(event) =>
                                setEditingYear((prev) => ({ ...prev, isCurrent: event.target.checked }))
                            }
                        />
                        Set as current academic year
                    </label>

                    <div className="academic-year-form-actions">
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

            {loadState === LIST_LOAD_STATES.LOADING ? (
                <p>Loading academic years...</p>
            ) : loadState === LIST_LOAD_STATES.EMPTY ? (
                <div>
                    <h2>No academic years yet</h2>
                    <p>Your academic years will appear here once created.</p>
                </div>
            ) : loadState === LIST_LOAD_STATES.READY ? (
                <div>
                    <p>Total academic years: {academicYears.length}</p>

                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Start Date</th>
                                <th>End Date</th>
                                <th>Status</th>
                                {(canUpdateAcademicYear || canDeleteAcademicYear) && <th>Actions</th>}
                            </tr>
                        </thead>

                        <tbody>
                            {academicYears.map((year) => (
                                <tr key={year._id}>
                                    <td>{year.name}</td>
                                    <td>
                                        {new Date(year.startDate).toLocaleDateString()}
                                    </td>
                                    <td>
                                        {new Date(year.endDate).toLocaleDateString()}
                                    </td>
                                    <td>
                                        {year.isCurrent ? "Current" : "Previous"}
                                    </td>
                                    {(canUpdateAcademicYear || canDeleteAcademicYear) && (
                                        <td>
                                            <div className="academic-year-actions">
                                                {canUpdateAcademicYear && (
                                                    <button
                                                        type="button"
                                                        className="edit-academic-year-button"
                                                        onClick={() => handleStartEdit(year)}
                                                        disabled={saving || updating || deletingId !== null}
                                                        aria-label={`Edit ${year.name}`}
                                                    >
                                                        Edit
                                                    </button>
                                                )}
                                                {canDeleteAcademicYear && (
                                                    year.isCurrent ? (
                                                        <span className="academic-year-current-label">Current year</span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="delete-academic-year-button"
                                                            onClick={() => handleRequestDelete(year)}
                                                            disabled={saving || updating || deletingId !== null}
                                                            aria-label={`Delete ${year.name}`}
                                                        >
                                                            {deletingId === year._id ? "Deleting…" : "Delete"}
                                                        </button>
                                                    )
                                                )}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : null}
        </div>
    );
}

export default AcademicYears;
