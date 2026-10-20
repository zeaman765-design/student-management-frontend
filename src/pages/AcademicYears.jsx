
import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { CONTROL_PERMISSIONS, hasPermission } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { LIST_LOAD_STATES, deriveListState } from "./listLoadState";
import "./AcademicYears.css";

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

    const { permissions } = usePermissions();
    const loadState = deriveListState({ loading, error: loadError, items: academicYears });
    const canCreateAcademicYear = hasPermission(permissions, CONTROL_PERMISSIONS.createAcademicYear);

const handleCreateAcademicYear = async (event) => {
    event.preventDefault();
    setMessage("");

    if (startDate >= endDate) {
        setMessage("End date must be after start date.");
        return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
        setMessage("Please log in again.");
        return;
    }

    setSaving(true);

    try {
        const { response, data } = await apiRequest("/api/academic-years", {
            method: "POST",
            authenticated: true,
            body: {
                name,
                startDate,
                endDate,
                isCurrent
            }
        });

        if (!response.ok) {
            setMessage(data.message || "Failed to create academic year.");
            return;
        }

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
        setMessage("Academic year created successfully.");
    } catch {
        setMessage("Could not connect to the server.");
    } finally {
        setSaving(false);
    }
};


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

    <button type="submit" disabled={saving}>
        {saving ? "Saving..." : "Create Academic Year"}
    </button>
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
