
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/client";
import { CONTROL_PERMISSIONS, PAGE_PERMISSIONS, SYSTEM_ADMIN_PERMISSION, hasPermission } from "../auth/permissions";
import { usePermissions } from "../hooks/usePermissions";
import { loadStudentFormOptions } from "./studentFormOptions";
import { LIST_LOAD_STATES, deriveListState } from "./listLoadState";
import { createStudent, updateStudent, deleteStudent, getStudentClassLabel, getStudentSectionLabel } from "./studentsPageData";
import {
    issueVerificationChallenge,
    loadVerificationEligibleUsers,
    formatVerificationExpiry,
    isStudentVerified,
    isStudentLinkable
} from "./studentVerificationData";
import "./StudentVerification.css";
import "./Students.css";

function Students() {
    const [students, setStudents] = useState([]);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [classes, setClasses] = useState([]);
    const [sections, setSections] = useState([]);
    const [selectedClass, setSelectedClass] = useState("");
    const [selectedSection, setSelectedSection] = useState("");

    const [name, setName] = useState("");
    const [age, setAge] = useState("");
    const [department, setDepartment] = useState("");
    const [year, setYear] = useState("");
    const [editingStudent, setEditingStudent] = useState(null);
    const [updating, setUpdating] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const updatingRef = useRef(false);
    const [search, setSearch] = useState("");
    const [sortOrder, setSortOrder] = useState("asc");
    const [currentPage, setCurrentPage] = useState(1);
    const [creating, setCreating] = useState(false);
    const [showForm, setShowForm] = useState(false);

    const { permissions } = usePermissions();
    const loadState = deriveListState({ loading, error: loadError, items: students });
    const canCreateStudent = hasPermission(permissions, CONTROL_PERMISSIONS.createStudent);
    const canUpdateStudent = hasPermission(permissions, CONTROL_PERMISSIONS.updateStudent);
    const canDeleteStudent = hasPermission(permissions, CONTROL_PERMISSIONS.deleteStudent);
    const canReadClasses = hasPermission(permissions, PAGE_PERMISSIONS.classes);
    const canReadSections = hasPermission(permissions, PAGE_PERMISSIONS.sections);
    const canIssueVerification = hasPermission(permissions, SYSTEM_ADMIN_PERMISSION);

    const [verifyingStudent, setVerifyingStudent] = useState(null);
    const [eligibleUsers, setEligibleUsers] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState("");
    const [issuingChallenge, setIssuingChallenge] = useState(false);
    const [issuanceSuccess, setIssuanceSuccess] = useState(null);
    const [issuanceError, setIssuanceError] = useState("");

    const studentsPerPage = 5;
    const totalPages = Math.max(
        1,
        Math.ceil(
            students.filter((student) => {
                const query = search.trim().toLowerCase();
                return (
                    String(student.name ?? "").toLowerCase().includes(query) ||
                    String(student.department ?? "").toLowerCase().includes(query)
                );
            }).length / studentsPerPage
        )
    );

    const handleCreateStudent = async (e) => {
        e.preventDefault();

        if (creating || !canCreateStudent) return;

        if (!name.trim()) {
            setMessage("Student name is required");
            return;
        }

        const ageNum = Number(age);
        if (!age || Number.isNaN(ageNum) || !Number.isInteger(ageNum) || ageNum < 15 || ageNum > 100) {
            setMessage("Age must be between 15 and 100");
            return;
        }

        if (!department.trim()) {
            setMessage("Department is required");
            return;
        }

        const yearNum = Number(year);
        if (!year || Number.isNaN(yearNum) || !Number.isInteger(yearNum) || yearNum < 1 || yearNum > 6) {
            setMessage("Year must be between 1 and 6");
            return;
        }

        setCreating(true);
        setMessage("");

        try {
            const result = await createStudent({
                request: apiRequest,
                data: {
                    name: name.trim(),
                    age: ageNum,
                    department: department.trim(),
                    year: yearNum,
                    class: selectedClass || null,
                    section: selectedSection || null
                }
            });

            if (!result.ok) {
                setMessage(result.message || "Failed to create student.");
                return;
            }

            setStudents((prev) => [...prev, result.data]);
            setCurrentPage(1);
            setName("");
            setAge("");
            setDepartment("");
            setSelectedClass("");
            setSelectedSection("");
            setYear("");
            setShowForm(false);
            setMessage(result.message || "Student created successfully!");
        } catch {
            setMessage("Could not connect to the server");
        } finally {
            setCreating(false);
        }
    };

    const handleRequestDelete = (student) => {
        if (deletingId !== null || updating || creating) return;
        setMessage("");
        setConfirmDelete(student);
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete || deletingId !== null || !canDeleteStudent || updating || creating) return;
        const student = confirmDelete;
        setDeletingId(student._id);
        setMessage("");
        try {
            const result = await deleteStudent({
                request: apiRequest,
                studentId: student._id
            });

            if (!result.ok) {
                setMessage(result.message || "Failed to delete student.");
                setConfirmDelete(null);
                return;
            }

            const updatedStudents = students.filter(
                (s) => s._id !== student._id
            );

            setStudents(updatedStudents);
            setCurrentPage((page) =>
                Math.min(
                    page,
                    Math.max(1, Math.ceil(updatedStudents.length / studentsPerPage))
                )
            );
            setMessage(result.message || "Student deleted successfully!");
            setConfirmDelete(null);
        } catch {
            setMessage("Could not connect to the server");
            setConfirmDelete(null);
        } finally {
            setDeletingId(null);
        }
    };

    const handleCancelDelete = () => {
        if (deletingId !== null) return;
        setConfirmDelete(null);
    };

    const handleUpdateStudent = async () => {
        if (!editingStudent || updating || updatingRef.current || !canUpdateStudent) return;

        const { _id, name, age, department, year } = editingStudent;

        if (!name || !name.trim()) {
            setMessage("Student name is required");
            return;
        }

        const ageNum = Number(age);
        if (!age || Number.isNaN(ageNum) || !Number.isInteger(ageNum) || ageNum < 15 || ageNum > 100) {
            setMessage("Age must be between 15 and 100");
            return;
        }

        if (!department || !department.trim()) {
            setMessage("Department is required");
            return;
        }

        const yearNum = Number(year);
        if (!year || Number.isNaN(yearNum) || !Number.isInteger(yearNum) || yearNum < 1 || yearNum > 6) {
            setMessage("Year must be between 1 and 6");
            return;
        }

        const selectedClassId = editingStudent.class ? editingStudent.class.trim() : null;
        let selectedSectionId = editingStudent.section ? editingStudent.section.trim() : null;

        if (!selectedClassId) {
            selectedSectionId = null;
        } else if (selectedSectionId && sections.length > 0) {
            const isSectionValid = sections.some((s) => {
                const sClassId = s.class?._id || s.class;
                return String(s._id) === String(selectedSectionId) && String(sClassId) === String(selectedClassId);
            });
            if (!isSectionValid) {
                selectedSectionId = null;
            }
        }

        updatingRef.current = true;
        setUpdating(true);
        setMessage("");

        try {
            const result = await updateStudent({
                request: (path, options) => apiRequest(path, { ...options, authenticated: true }),
                studentId: _id,
                data: {
                    name: name.trim(),
                    age: ageNum,
                    department: department.trim(),
                    year: yearNum,
                    class: selectedClassId,
                    section: selectedSectionId
                }
            });

            if (!result.ok) {
                setMessage(result.message || "Failed to update student.");
                return;
            }

            const updated = result.data;
            const populated = {
                ...updated,
                class: typeof updated?.class === "object" && updated?.class !== null
                    ? updated.class
                    : (updated?.class ? (classes.find((c) => c._id === updated.class) || updated.class) : null),
                section: typeof updated?.section === "object" && updated?.section !== null
                    ? updated.section
                    : (updated?.section ? (sections.find((s) => s._id === updated.section) || updated.section) : null)
            };

            setStudents((prev) =>
                prev.map((student) => student._id === _id ? populated : student)
            );

            setEditingStudent(null);
            setMessage(result.message || "Student updated successfully!");
        } finally {
            updatingRef.current = false;
            setUpdating(false);
        }
    };

    const handleOpenVerification = async (student) => {
        setVerifyingStudent(student);
        setSelectedUserId("");
        setIssuanceSuccess(null);
        setIssuanceError("");
        setLoadingUsers(true);

        const result = await loadVerificationEligibleUsers({
            request: (path, options) => apiRequest(path, { ...options, authenticated: true })
        });

        if (result.ok) {
            setEligibleUsers(result.users);
        } else {
            setIssuanceError(result.message || "Failed to load user accounts.");
        }
        setLoadingUsers(false);
    };

    const handleIssueVerification = async () => {
        if (!verifyingStudent || !selectedUserId || issuingChallenge) return;

        setIssuingChallenge(true);
        setIssuanceError("");
        setIssuanceSuccess(null);

        const result = await issueVerificationChallenge({
            request: (path, options) => apiRequest(path, { ...options, authenticated: true }),
            studentId: verifyingStudent._id,
            intendedUserId: selectedUserId
        });

        if (!result.ok) {
            if (result.notReady) {
                setIssuanceError("Student verification service is currently disabled or pending activation. Challenge could not be issued.");
            } else {
                setIssuanceError(result.message || "Failed to issue verification challenge.");
            }
        } else {
            setIssuanceSuccess({
                challengeId: result.challengeId,
                expiresAt: result.expiresAt,
                message: result.message
            });
        }
        setIssuingChallenge(false);
    };

    useEffect(() => {
        const getStudents = async () => {
            try {
                const { response, data } = await apiRequest("/api/students", {
                    authenticated: true
                });

                if (!response.ok) {
                    setLoadError(data.message || "Failed to load students.");
                    return;
                }

                if (!Array.isArray(data)) {
                    setLoadError("The server returned an invalid students response.");
                    return;
                }

                setStudents(data);
                setLoadError("");
            } catch {
                setLoadError("Could not connect to the server");
            } finally {
                setLoading(false);
            }
        };

        getStudents();
    }, []);



    useEffect(() => {
        const fetchClassesAndSections = async () => {
            const options = await loadStudentFormOptions({
                request: (path) => apiRequest(path, { authenticated: true }),
                canReadClasses,
                canReadSections
            });

            setClasses(options.classes);
            setSections(options.sections);
        };

        fetchClassesAndSections();
    }, [canReadClasses, canReadSections]);


    const filteredStudents = students
        .filter((student) => {
            const query = search.trim().toLowerCase();
            return (
                String(student.name ?? "").toLowerCase().includes(query) ||
                String(student.department ?? "").toLowerCase().includes(query)
            );
        })
        .sort((a, b) => {
            const comparison = String(a.name ?? "").localeCompare(
                String(b.name ?? "")
            );
            return sortOrder === "asc" ? comparison : -comparison;
        });

    const visibleStudents = filteredStudents.slice(
        (currentPage - 1) * studentsPerPage,
        currentPage * studentsPerPage
    );

    return (
        <div className="students-page">
            <div className="students-heading">
                <div>
                    <p className="eyebrow">MANAGEMENT</p>
                    <h1>Students</h1>
                    <p className="dashboard-subtitle">
                        Manage student records, departments, and academic years.
                    </p>
                </div>

                {canCreateStudent && (
                    <button
                        className="student-primary-button"
                        onClick={() => {
                            setEditingStudent(null);
                            setShowForm((current) => !current);
                            setMessage("");
                        }}
                    >
                        <span>＋</span> Add Student
                    </button>
                )}
            </div>

            <div className="student-summary-grid">
                <div className="student-summary-card">
                    <div className="student-summary-icon">♙</div>
                    <div>
                        <p>Total Students</p>
                        <h2>{students.length}</h2>
                    </div>
                </div>

                <div className="student-summary-card">
                    <div className="student-summary-icon purple">⌕</div>
                    <div>
                        <p>Search Results</p>
                        <h2>{filteredStudents.length}</h2>
                    </div>
                </div>

                <div className="student-summary-card">
                    <div className="student-summary-icon green">✓</div>
                    <div>
                        <p>Record Status</p>
                        <h2>{loading ? "Loading" : loadState === LIST_LOAD_STATES.ERROR ? "Unavailable" : "Available"}</h2>
                    </div>
                </div>
            </div>

            {loadError && (
                <div
                    className="student-message student-message-error"
                    role="alert"
                >
                    <span>!</span>
                    {loadError}
                </div>
            )}

            {message && (
                <div
                    className={`student-message ${message.toLowerCase().includes("success")
                        ? "student-message-success"
                        : "student-message-error"
                        }`}
                    role="status"
                >
                    <span>
                        {message.toLowerCase().includes("success") ? "✓" : "!"}
                    </span>
                    {message}
                    <button
                        type="button"
                        onClick={() => setMessage("")}
                        aria-label="Dismiss message"
                    >
                        ×
                    </button>
                </div>
            )}

            {showForm && canCreateStudent && (
                <section className="student-panel student-form-panel">
                    <div className="student-panel-heading">
                        <div>
                            <h2>Add New Student</h2>
                            <p>Enter the student's information below.</p>
                        </div>
                        <button
                            className="student-close-button"
                            type="button"
                            onClick={() => setShowForm(false)}
                        >
                            ×
                        </button>
                    </div>

                    <form onSubmit={handleCreateStudent} className="student-form-grid">
                        <div className="student-field">
                            <label htmlFor="new-name">Full name</label>
                            <input
                                id="new-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Enter student name"
                                required
                            />
                        </div>

                        <div className="student-field">
                            <label htmlFor="new-age">Age</label>
                            <input
                                id="new-age"
                                type="number"
                                min="15"
                                max="100"
                                value={age}
                                onChange={(e) => setAge(e.target.value)}
                                placeholder="15–100"
                                required
                            />
                        </div>

                        <div className="student-field">
                            <label htmlFor="new-department">Department</label>
                            <input
                                id="new-department"
                                value={department}
                                onChange={(e) => setDepartment(e.target.value)}
                                placeholder="e.g. Computer Science, Electrical Engineering"
                                required
                            />
                        </div>


                        <div className="student-field">
                            <label htmlFor="studentClass">Class</label>
                            <select
                                id="studentClass"
                                value={selectedClass}
                                onChange={(e) => {
                                    setSelectedClass(e.target.value);
                                    setSelectedSection("");
                                }}
                            >
                                <option value="">Select Class</option>
                                {classes.map((classItem) => (
                                    <option key={classItem._id} value={classItem._id}>
                                        {classItem.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="student-field">
                            <label htmlFor="studentSection">Section</label>
                            <select
                                id="studentSection"
                                value={selectedSection}
                                onChange={(e) => setSelectedSection(e.target.value)}
                                disabled={!selectedClass}
                            >
                                <option value="">Select Section</option>
                                {sections
                                    .filter((sectionItem) => {
                                        const sectionClassId =
                                            sectionItem.class?._id || sectionItem.class;
                                        return sectionClassId === selectedClass;
                                    })
                                    .map((sectionItem) => (
                                        <option key={sectionItem._id} value={sectionItem._id}>
                                            {sectionItem.name}
                                        </option>
                                    ))}
                            </select>
                        </div>


                        <div className="student-field">
                            <label htmlFor="new-year">Study year</label>
                            <select
                                id="new-year"
                                value={year}
                                onChange={(e) => setYear(e.target.value)}
                                required
                            >
                                <option value="">Select year</option>
                                {[1, 2, 3, 4, 5, 6].map((item) => (
                                    <option key={item} value={item}>
                                        Year {item}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="student-form-actions">
                            <button
                                type="button"
                                className="student-secondary-button"
                                onClick={() => setShowForm(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="student-primary-button"
                                disabled={creating}
                            >
                                {creating ? "Adding..." : "Save Student"}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            {editingStudent && canUpdateStudent && (
                <section className="student-panel student-form-panel">
                    <div className="student-panel-heading">
                        <div>
                            <h2>Edit Student</h2>
                            <p>Update the selected student's details.</p>
                        </div>
                        <button
                            className="student-close-button"
                            type="button"
                            onClick={() => setEditingStudent(null)}
                        >
                            ×
                        </button>
                    </div>

                    <form
                        className="student-form-grid"
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleUpdateStudent();
                        }}
                    >
                        <div className="student-field">
                            <label htmlFor="edit-name">Full name</label>
                            <input
                                id="edit-name"
                                value={editingStudent.name}
                                onChange={(e) =>
                                    setEditingStudent({
                                        ...editingStudent,
                                        name: e.target.value
                                    })
                                }
                                required
                            />
                        </div>

                        <div className="student-field">
                            <label htmlFor="edit-age">Age</label>
                            <input
                                id="edit-age"
                                type="number"
                                min="15"
                                max="100"
                                value={editingStudent.age}
                                onChange={(e) =>
                                    setEditingStudent({
                                        ...editingStudent,
                                        age: e.target.value
                                    })
                                }
                                required
                            />
                        </div>

                        <div className="student-field">
                            <label htmlFor="edit-department">Department</label>
                            <input
                                id="edit-department"
                                value={editingStudent.department}
                                onChange={(e) =>
                                    setEditingStudent({
                                        ...editingStudent,
                                        department: e.target.value
                                    })
                                }
                                required
                            />
                        </div>

                        <div className="student-field">
                            <label htmlFor="edit-studentClass">Class</label>
                            <select
                                id="edit-studentClass"
                                value={editingStudent.class || ""}
                                onChange={(e) => {
                                    const newClass = e.target.value;
                                    setEditingStudent((prev) => ({
                                        ...prev,
                                        class: newClass,
                                        section: ""
                                    }));
                                }}
                            >
                                <option value="">Select Class</option>
                                {classes.map((classItem) => (
                                    <option key={classItem._id} value={classItem._id}>
                                        {classItem.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="student-field">
                            <label htmlFor="edit-studentSection">Section</label>
                            <select
                                id="edit-studentSection"
                                value={editingStudent.section || ""}
                                onChange={(e) => {
                                    const newSection = e.target.value;
                                    setEditingStudent((prev) => ({
                                        ...prev,
                                        section: newSection
                                    }));
                                }}
                                disabled={!editingStudent.class}
                            >
                                <option value="">Select Section</option>
                                {sections
                                    .filter((sectionItem) => {
                                        const sectionClassId =
                                            sectionItem.class?._id || sectionItem.class;
                                        return sectionClassId === editingStudent.class;
                                    })
                                    .map((sectionItem) => (
                                        <option key={sectionItem._id} value={sectionItem._id}>
                                            {sectionItem.name}
                                        </option>
                                    ))}
                            </select>
                        </div>

                        <div className="student-field">
                            <label htmlFor="edit-year">Study year</label>
                            <select
                                id="edit-year"
                                value={editingStudent.year}
                                onChange={(e) =>
                                    setEditingStudent({
                                        ...editingStudent,
                                        year: e.target.value
                                    })
                                }
                                required
                            >
                                {[1, 2, 3, 4, 5, 6].map((item) => (
                                    <option key={item} value={item}>
                                        Year {item}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="student-form-actions">
                            <button
                                type="button"
                                className="student-secondary-button"
                                onClick={() => setEditingStudent(null)}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="student-primary-button"
                                disabled={updating}
                            >
                                {updating ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <section className="student-panel">
                <div className="student-panel-heading student-list-heading">
                    <div>
                        <h2>Student Directory</h2>
                        <p>
                            {filteredStudents.length}{" "}
                            {filteredStudents.length === 1 ? "record" : "records"} found
                        </p>
                    </div>

                    <div className="student-toolbar">
                        <div className="student-search">
                            <span>⌕</span>
                            <input
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setCurrentPage(1);
                                }}
                                placeholder="Search students..."
                                aria-label="Search by name or department"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch("");
                                        setCurrentPage(1);
                                    }}
                                    aria-label="Clear search"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        <select
                            className="student-sort"
                            value={sortOrder}
                            onChange={(e) => {
                                setSortOrder(e.target.value);
                                setCurrentPage(1);
                            }}
                            aria-label="Sort students by name"
                        >
                            <option value="asc">Name: A–Z</option>
                            <option value="desc">Name: Z–A</option>
                        </select>
                    </div>
                </div>

                {loadState === LIST_LOAD_STATES.LOADING ? (
                    <div className="student-empty-state">
                        <div className="student-loading-spinner"></div>
                        <p>Loading student records...</p>
                    </div>
                ) : loadState === LIST_LOAD_STATES.ERROR ? null : filteredStudents.length === 0 ? (
                    <div className="student-empty-state">
                        <div className="student-empty-icon">♙</div>
                        <h3>
                            {students.length === 0
                                ? "No students yet"
                                : "No matching students"}
                        </h3>
                        <p>
                            {students.length === 0
                                ? "Add your first student to get started."
                                : "Try another name or department."}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="student-table-wrapper">
                            <table className="student-table">
                                <thead>
                                    <tr>
                                        <th>STUDENT</th>
                                        <th>AGE</th>
                                        <th>DEPARTMENT</th>
                                        <th>STUDY YEAR</th>
                                        <th>CLASS</th>
                                        <th>SECTION</th>
                                        <th>STATUS</th>
                                        <th>ACTIONS</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {visibleStudents.map((student) => (
                                        <tr key={student._id}>
                                            <td>
                                                <div className="student-identity">
                                                    <div className="student-avatar">
                                                        {String(student.name || "?")
                                                            .trim()
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>
                                                    <strong>{student.name}</strong>
                                                </div>
                                            </td>
                                            <td>{student.age}</td>
                                            <td>
                                                <span className="department-badge">
                                                    {student.department}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="year-badge">
                                                    Year {student.year}
                                                </span>
                                            </td>
                                            <td>{getStudentClassLabel(student.class, classes)}</td>
                                            <td>{getStudentSectionLabel(student.section, sections)}</td>
                                            <td>
                                                {isStudentVerified(student) ? (
                                                    <span className="verification-badge verified" title="Identity Verified">
                                                        ✓ Verified
                                                    </span>
                                                ) : (
                                                    <span className="verification-badge unverified">
                                                        Unverified
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <div className="student-row-actions">
                                                    {canIssueVerification && isStudentLinkable(student) && (
                                                        <button
                                                            type="button"
                                                            className="student-edit-button"
                                                            style={{ background: "#2563eb", color: "#ffffff", borderColor: "#2563eb" }}
                                                            onClick={() => handleOpenVerification(student)}
                                                        >
                                                            Verify ID
                                                        </button>
                                                    )}
                                                    {canUpdateStudent && (
                                                        <button
                                                            type="button"
                                                            className="student-edit-button"
                                                            onClick={() => {
                                                                setShowForm(false);
                                                                const studentClassId = student.class?._id || student.class || "";
                                                                let studentSectionId = student.section?._id || student.section || "";
                                                                if (!studentClassId) {
                                                                    studentSectionId = "";
                                                                } else if (studentSectionId && sections.length > 0) {
                                                                    const isValid = sections.some((s) => {
                                                                        const sClassId = s.class?._id || s.class;
                                                                        return String(s._id) === String(studentSectionId) && String(sClassId) === String(studentClassId);
                                                                    });
                                                                    if (!isValid) {
                                                                        studentSectionId = "";
                                                                    }
                                                                }
                                                                setEditingStudent({
                                                                    ...student,
                                                                    year: String(student.year),
                                                                    class: studentClassId ? String(studentClassId) : "",
                                                                    section: studentSectionId ? String(studentSectionId) : ""
                                                                });
                                                                setMessage("");
                                                            }}
                                                        >
                                                            Edit
                                                        </button>
                                                    )}
                                                    {canDeleteStudent && (
                                                        <button
                                                            type="button"
                                                            className="student-delete-button"
                                                            onClick={() =>
                                                                handleRequestDelete(student)
                                                            }
                                                            disabled={deletingId !== null || updating || creating}
                                                        >
                                                            {deletingId === student._id ? "Deleting\u2026" : "Delete"}
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="student-pagination">
                            <p>
                                Showing{" "}
                                {(currentPage - 1) * studentsPerPage + 1}–
                                {Math.min(
                                    currentPage * studentsPerPage,
                                    filteredStudents.length
                                )}{" "}
                                of {filteredStudents.length} students
                            </p>

                            <div className="pagination-controls">
                                <button
                                    type="button"
                                    className="student-page-button"
                                    onClick={() =>
                                        setCurrentPage((page) => Math.max(1, page - 1))
                                    }
                                    disabled={currentPage === 1}
                                >
                                    ← Previous
                                </button>

                                <span>
                                    Page {currentPage} of{" "}
                                    {Math.ceil(filteredStudents.length / studentsPerPage)}
                                </span>

                                <button
                                    type="button"
                                    className="student-page-button"
                                    onClick={() =>
                                        setCurrentPage((page) =>
                                            Math.min(totalPages, page + 1)
                                        )
                                    }
                                    disabled={currentPage >= totalPages}
                                >
                                    Next →
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </section>
            {verifyingStudent && (
                <div className="verification-modal-overlay" role="dialog" aria-modal="true">
                    <div className="verification-modal">
                        <div className="verification-modal-header">
                            <h3>Issue Verification Challenge</h3>
                            <button
                                type="button"
                                className="verification-modal-close"
                                onClick={() => {
                                    setVerifyingStudent(null);
                                    setIssuanceSuccess(null);
                                    setIssuanceError("");
                                }}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        <div className="verification-modal-body">
                            <div className="verification-target-summary">
                                <strong>Target Student:</strong> {verifyingStudent.name} (Dept: {verifyingStudent.department}, Year {verifyingStudent.year})
                            </div>

                            {issuanceSuccess ? (
                                <div className="verification-success-card" style={{ padding: "8px 0" }}>
                                    <div className="verification-success-icon" style={{ fontSize: "32px", marginBottom: "8px" }}>✓</div>
                                    <h4 style={{ margin: "0 0 6px 0", color: "#0f172a" }}>Challenge Issued Successfully</h4>
                                    <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#475569" }}>{issuanceSuccess.message}</p>

                                    <div className="verification-field" style={{ textAlign: "left" }}>
                                        <label>Challenge ID (provide this to the student):</label>
                                        <div className="challenge-id-box">{issuanceSuccess.challengeId}</div>
                                    </div>

                                    <div style={{ marginTop: "12px", fontSize: "12px", color: "#64748b" }}>
                                        <strong>Expires:</strong> {formatVerificationExpiry(issuanceSuccess.expiresAt)}
                                    </div>

                                    <div className="verification-notice" style={{ marginTop: "16px", textAlign: "left" }}>
                                        <span>ℹ</span>
                                        <div>
                                            The 43-character verification code has been dispatched to the user's registered email.
                                            Verification codes are never displayed on screen.
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        className="student-primary-button"
                                        style={{ marginTop: "16px", width: "100%" }}
                                        onClick={() => {
                                            setVerifyingStudent(null);
                                            setIssuanceSuccess(null);
                                            setIssuanceError("");
                                        }}
                                    >
                                        Done
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className="verification-notice">
                                        <span>ℹ</span>
                                        <div>
                                            Select the intended user account. The verification challenge will be securely bound to both records,
                                            and the verification code will be sent directly to the account's existing registered email.
                                        </div>
                                    </div>

                                    {issuanceError && (
                                        <div className="verification-alert error" role="alert">
                                            {issuanceError}
                                        </div>
                                    )}

                                    <div className="verification-field">
                                        <label htmlFor="intendedUserSelect">Select Intended User Account</label>
                                        {loadingUsers ? (
                                            <p style={{ fontSize: "13px", color: "#64748b" }}>Loading registered user accounts...</p>
                                        ) : (
                                            <select
                                                id="intendedUserSelect"
                                                value={selectedUserId}
                                                onChange={(e) => setSelectedUserId(e.target.value)}
                                                disabled={issuingChallenge || eligibleUsers.length === 0}
                                                style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                                            >
                                                <option value="">-- Choose User Account --</option>
                                                {eligibleUsers.map((u) => (
                                                    <option key={u._id} value={u._id}>
                                                        {u.name} ({u.email}) — {u.role}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                        <span className="field-help">
                                            Only existing user accounts can be selected. Arbitrary email addresses are not permitted.
                                        </span>
                                    </div>

                                    <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "16px" }}>
                                        <button
                                            type="button"
                                            className="student-secondary-button"
                                            onClick={() => {
                                                setVerifyingStudent(null);
                                                setIssuanceSuccess(null);
                                                setIssuanceError("");
                                            }}
                                            disabled={issuingChallenge}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            className="student-primary-button"
                                            onClick={handleIssueVerification}
                                            disabled={issuingChallenge || !selectedUserId || loadingUsers}
                                        >
                                            {issuingChallenge ? "Issuing..." : "Issue Challenge"}
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {confirmDelete && (
                <div
                    className="students-confirm-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="confirm-delete-heading"
                >
                    <div className="students-confirm-dialog">
                        <h2 id="confirm-delete-heading">Delete Student</h2>
                        <p>
                            Are you sure you want to delete student{" "}
                            <strong>{confirmDelete.name}</strong>?
                        </p>
                        {(confirmDelete.linkedUser || confirmDelete.identityVerifiedAt) && (
                            <p className="students-confirm-warning">
                                Warning: This student record has an active linked user account or verified identity and cannot be deleted.
                            </p>
                        )}
                        <div className="students-confirm-actions">
                            <button
                                type="button"
                                className="students-confirm-delete-button"
                                onClick={handleConfirmDelete}
                                disabled={deletingId !== null}
                            >
                                {deletingId === confirmDelete._id ? "Deleting\u2026" : "Yes, Delete"}
                            </button>
                            <button
                                type="button"
                                className="students-confirm-cancel-button"
                                onClick={handleCancelDelete}
                                disabled={deletingId !== null}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Students;
