import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import {
    CONTROL_PERMISSIONS,
    PAGE_PERMISSIONS,
    PERMISSION_STATES,
    hasPermission
} from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { loadSectionsPageData, deleteSection, updateSection } from "./sectionsPageData";
import { LIST_LOAD_STATES, deriveListState } from "./listLoadState";
import "./Sections.css";
function Sections() {
    const [sections, setSections] = useState([]);
    const [classes, setClasses] = useState([]);
    const [sectionName, setSectionName] = useState("");
    const [selectedClass, setSelectedClass] = useState("");
    const [capacity, setCapacity] = useState("40");
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [loadError, setLoadError] = useState("");
    const [deletingId, setDeletingId] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [editingSection, setEditingSection] = useState(null);
    const [updating, setUpdating] = useState(false);

    const { state, permissions } = usePermissions();
    const loadState = deriveListState({ loading, error: loadError, items: sections });
    const canCreateSection = hasPermission(permissions, CONTROL_PERMISSIONS.createSection);
    const canUpdateSection = hasPermission(permissions, CONTROL_PERMISSIONS.updateSection);
    const canDeleteSection = hasPermission(permissions, CONTROL_PERMISSIONS.deleteSection);
    const canReadClasses = hasPermission(permissions, PAGE_PERMISSIONS.classes);

    const handleDeleteSection = (section) => {
        if (!canDeleteSection || deletingId !== null || updating) return;
        setConfirmDelete(section);
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null || !canDeleteSection || updating) return;
        const section = confirmDelete;
        setConfirmDelete(null);
        setMessage("");
        setDeletingId(section._id);

        const result = await deleteSection({
            request: (path, options) => apiRequest(path, { ...options, authenticated: true }),
            sectionId: section._id
        });

        setDeletingId(null);

        if (!result.ok) {
            setMessage(result.message || "Failed to delete section.");
            return;
        }

        setSections((previousSections) =>
            previousSections.filter((s) => s._id !== section._id)
        );
        setMessage(result.message || "Section deleted successfully!");
    };

    const handleCancelDelete = () => {
        setConfirmDelete(null);
    };

    const handleStartEdit = (section) => {
        if (!canUpdateSection || updating || deletingId !== null) return;
        setMessage("");
        const classId = typeof section.class === "object" && section.class !== null
            ? section.class._id
            : (section.class || "");
        setEditingSection({
            _id: section._id,
            name: section.name || "",
            classId: classId || "",
            capacity: String(section.capacity ?? 40)
        });
    };

    const handleCancelEdit = () => {
        setEditingSection(null);
    };

    const handleUpdateSection = async (event) => {
        event.preventDefault();
        if (!editingSection || !canUpdateSection) return;

        if (!editingSection.name || !editingSection.name.trim()) {
            setMessage("Section name is required.");
            return;
        }

        if (!editingSection.classId || !editingSection.classId.trim()) {
            setMessage("Class selection is required.");
            return;
        }

        const capacityNum = Number(editingSection.capacity);
        if (!Number.isInteger(capacityNum) || capacityNum < 1) {
            setMessage("Capacity must be a positive integer.");
            return;
        }

        setUpdating(true);
        setMessage("");

        const result = await updateSection({
            request: (path, options) => apiRequest(path, { ...options, authenticated: true }),
            sectionId: editingSection._id,
            data: {
                name: editingSection.name.trim(),
                classId: editingSection.classId.trim(),
                capacity: capacityNum
            }
        });

        setUpdating(false);

        if (!result.ok) {
            setMessage(result.message || "Failed to update section.");
            return;
        }

        const updated = result.data;
        const populated = {
            ...updated,
            class: typeof updated.class === "object" && updated.class !== null
                ? updated.class
                : (classes.find((c) => c._id === (updated.class || editingSection.classId)) || {
                    _id: editingSection.classId,
                    name: "Unknown class"
                })
        };

        setSections((previousSections) =>
            previousSections.map((item) =>
                item._id === populated._id ? populated : item
            ).sort((a, b) => a.name.localeCompare(b.name))
        );

        setEditingSection(null);
        setMessage(result.message || "Section updated successfully!");
    };

    useEffect(() => {
        if (state !== PERMISSION_STATES.READY) return undefined;

        let active = true;

        const loadData = async () => {
            const data = await loadSectionsPageData({
                request: (path) => apiRequest(path, { authenticated: true }),
                canReadClasses
            });

            if (!active) return;

            if (!data.sectionsResult) {
                setLoadError("Could not connect to the server.");
            } else if (!data.sectionsResult.response.ok) {
                setLoadError(data.sectionsResult.data?.message || "Failed to load sections.");
            } else if (!data.sectionsValid) {
                setLoadError("The server returned an invalid sections response.");
            } else {
                setSections(data.sections);
                setClasses(data.classes);
                setLoadError("");
            }

            setLoading(false);
        };

        loadData();
        return () => { active = false; };
    }, [state, canReadClasses]);

    return (
        <div className="sections-page">
            <h1>Sections</h1>
            <p>Manage sections within each class.</p>

            {confirmDelete && (
                <div
                    className="sections-confirm-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="confirm-delete-heading"
                >
                    <div className="sections-confirm-dialog">
                        <h2 id="confirm-delete-heading">Delete Section</h2>
                        <p>
                            Are you sure you want to delete <strong>{confirmDelete.name}</strong>?
                            This action cannot be undone.
                        </p>
                        <div className="sections-confirm-actions">
                            <button
                                type="button"
                                className="sections-confirm-delete-button"
                                onClick={handleConfirmDelete}
                                disabled={deletingId !== null || updating}
                            >
                                Delete
                            </button>
                            <button
                                type="button"
                                className="sections-confirm-cancel-button"
                                onClick={handleCancelDelete}
                                disabled={deletingId !== null || updating}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {canCreateSection && (
                <form
                    className="sections-form"
                    onSubmit={async (event) => {
                        event.preventDefault();
                        if (updating || deletingId !== null) return;
                        setMessage("");

                        try {
                            const { response, data } = await apiRequest("/api/sections", {
                                method: "POST",
                                authenticated: true,
                                body: {
                                    name: sectionName,
                                    classId: selectedClass,
                                    capacity: Number(capacity)
                                }
                            });

                            if (!response.ok) {
                                setMessage(data.message || "Failed to create section.");
                                return;
                            }

                            const createdSection = {
                                ...data,
                                class: classes.find(
                                    (schoolClass) => schoolClass._id === selectedClass
                                )
                            };

                            setSections((previousSections) =>
                                [...previousSections, createdSection].sort((a, b) =>
                                    a.name.localeCompare(b.name)
                                )
                            );

                            setSectionName("");
                            setSelectedClass("");
                            setCapacity("40");
                            setMessage("Section created successfully!");
                        } catch {
                            setMessage("Could not connect to the server.");
                        }
                    }}
                >
                    <div>
                        <label htmlFor="sectionName">Section name</label>
                        <input
                            id="sectionName"
                            type="text"
                            value={sectionName}
                            onChange={(event) => setSectionName(event.target.value)}
                            placeholder="e.g. Section B"
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="classSelect">Class</label>
                        <select
                            id="classSelect"
                            value={selectedClass}
                            onChange={(event) => setSelectedClass(event.target.value)}
                            disabled={classes.length === 0}
                            required
                        >
                            <option value="" disabled>
                                {classes.length === 0 ? "No classes available" : "Select a class"}
                            </option>

                            {classes.map((schoolClass) => (
                                <option key={schoolClass._id} value={schoolClass._id}>
                                    {schoolClass.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label htmlFor="capacity">Capacity</label>
                        <input
                            id="capacity"
                            type="number"
                            min="1"
                            step="1"
                            value={capacity}
                            onChange={(event) => setCapacity(event.target.value)}
                            required
                        />
                    </div>

                    <button type="submit" disabled={updating || deletingId !== null}>Create Section</button>
                </form>
            )}

            {editingSection && canUpdateSection && (
                <form
                    onSubmit={handleUpdateSection}
                    className="edit-section-form"
                    aria-labelledby="edit-section-heading"
                >
                    <div className="edit-form-header">
                        <h2 id="edit-section-heading">Edit Section</h2>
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

                    <div className="section-form-fields">
                        <div>
                            <label htmlFor="edit-section-name">Section name</label>
                            <input
                                id="edit-section-name"
                                type="text"
                                value={editingSection.name}
                                onChange={(event) =>
                                    setEditingSection((prev) => ({ ...prev, name: event.target.value }))
                                }
                                placeholder="e.g. Section B"
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="edit-section-class">Class</label>
                            <select
                                id="edit-section-class"
                                value={editingSection.classId}
                                onChange={(event) =>
                                    setEditingSection((prev) => ({ ...prev, classId: event.target.value }))
                                }
                                disabled={classes.length === 0}
                                required
                            >
                                <option value="" disabled>
                                    {classes.length === 0 ? "No classes available" : "Select a class"}
                                </option>
                                {classes.map((schoolClass) => (
                                    <option key={schoolClass._id} value={schoolClass._id}>
                                        {schoolClass.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label htmlFor="edit-section-capacity">Capacity</label>
                            <input
                                id="edit-section-capacity"
                                type="number"
                                min="1"
                                step="1"
                                value={editingSection.capacity}
                                onChange={(event) =>
                                    setEditingSection((prev) => ({ ...prev, capacity: event.target.value }))
                                }
                                required
                            />
                        </div>
                    </div>

                    <div className="section-form-actions">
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

            {loadState === LIST_LOAD_STATES.LOADING && <p>Loading sections...</p>}

            {loadError && <p role="alert">{loadError}</p>}

            {message && <p role="alert">{message}</p>}

            {loadState === LIST_LOAD_STATES.EMPTY && (
                <p>No sections found yet.</p>
            )}

            {loadState === LIST_LOAD_STATES.READY && sections.length > 0 && (
                <div className="sections-table-wrapper">
                    <table className="sections-table">
                        <thead>
                            <tr>
                                <th>Section</th>
                                <th>Class</th>
                                <th>Capacity</th>
                                {(canUpdateSection || canDeleteSection) && <th>Actions</th>}
                            </tr>
                        </thead>

                        <tbody>
                            {sections.map((section) => (
                                <tr key={section._id}>
                                    <td>{section.name}</td>
                                    <td>
                                        {section.class?.name || "Unknown class"}
                                    </td>
                                    <td>{section.capacity}</td>
                                    {(canUpdateSection || canDeleteSection) && (
                                        <td>
                                            <div className="sections-actions">
                                                {canUpdateSection && (
                                                    <button
                                                        type="button"
                                                        className="edit-section-button"
                                                        onClick={() => handleStartEdit(section)}
                                                        disabled={updating || deletingId !== null}
                                                        aria-label={`Edit ${section.name}`}
                                                    >
                                                        Edit
                                                    </button>
                                                )}
                                                {canDeleteSection && (
                                                    <button
                                                        type="button"
                                                        className="sections-delete-button"
                                                        onClick={() => handleDeleteSection(section)}
                                                        disabled={updating || deletingId !== null}
                                                        aria-label={`Delete ${section.name}`}
                                                    >
                                                        {deletingId === section._id ? "Deleting\u2026" : "Delete"}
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

export default Sections;
