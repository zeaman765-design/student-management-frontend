import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import {
    CONTROL_PERMISSIONS,
    PAGE_PERMISSIONS,
    PERMISSION_STATES,
    hasPermission
} from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { loadSectionsPageData, deleteSection } from "./sectionsPageData";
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

    const { state, permissions } = usePermissions();
    const loadState = deriveListState({ loading, error: loadError, items: sections });
    const canCreateSection = hasPermission(permissions, CONTROL_PERMISSIONS.createSection);
    const canDeleteSection = hasPermission(permissions, CONTROL_PERMISSIONS.deleteSection);
    const canReadClasses = hasPermission(permissions, PAGE_PERMISSIONS.classes);

    const handleDeleteSection = (section) => {
        if (!canDeleteSection || deletingId !== null) return;
        setConfirmDelete(section);
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null || !canDeleteSection) return;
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
                                disabled={deletingId !== null}
                            >
                                Delete
                            </button>
                            <button
                                type="button"
                                className="sections-confirm-cancel-button"
                                onClick={handleCancelDelete}
                                disabled={deletingId !== null}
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

    <button type="submit">Create Section</button>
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
                            {canDeleteSection && <th>Actions</th>}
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
                                {canDeleteSection && (
                                    <td>
                                        <button
                                            type="button"
                                            className="sections-delete-button"
                                            onClick={() => handleDeleteSection(section)}
                                            disabled={deletingId !== null}
                                            aria-label={`Delete ${section.name}`}
                                        >
                                            {deletingId === section._id ? "Deleting\u2026" : "Delete"}
                                        </button>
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
