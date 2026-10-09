import { useEffect, useState } from "react";

function Students() {
    const [students, setStudents] = useState([]);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);

    const [name, setName] = useState("");
    const [age, setAge] = useState("");
    const [department, setDepartment] = useState("");
    const [year, setYear] = useState("");
    const [editingStudent, setEditingStudent] = useState(null);
    const [updating, setUpdating] = useState(false);
    const [search, setSearch] = useState("");
    const [sortOrder, setSortOrder] = useState("asc");
    const [currentPage, setCurrentPage] = useState(1);
const studentsPerPage = 5;

    const [creating, setCreating] = useState(false);

    const handleCreateStudent = async (e) => {
        e.preventDefault();

        if (!name.trim()) {
            setMessage("Student name is required");
            return;
        }
        if (!age || Number(age) < 15 || Number(age) > 100) {
            setMessage("Age must be between 15 and 100");
            return;
        }
        if (!department.trim()) {
            setMessage("Department is required");
            return;
        }
        if (!year || Number(year) < 1 || Number(year) > 10) {
            setMessage("Year must be between 1 and 10");
            return;
        }

        setCreating(true);

        const token = localStorage.getItem("token");

        try {
            const response = await fetch("http://localhost:3000/api/students", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    name: name.trim(),
                    age: Number(age),
                    department: department.trim(),
                    year: Number(year)
                })
            });

            const data = await response.json();

            if (!response.ok) {
                setMessage(data.message || "Failed to create student.");
                return;
            }

            setStudents((prevStudents) => [...prevStudents, data]);
            setCurrentPage(1);

            setName("");
            setAge("");
            setDepartment("");
            setYear("");

            setMessage("Student created successfully!");
        } catch (error) {
            setMessage("Could not connect to the server");
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteStudent = async (id) => {
        const confirmed = window.confirm("Are you sure you want to delete this student?");

        if (!confirmed) {
            return;
        }

        const token = localStorage.getItem("token");

        try {
            const response = await fetch(`http://localhost:3000/api/students/${id}`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                setMessage(data.message || "Failed to delete student.");
                return;
            }

            setStudents((prevStudents) => prevStudents.filter((student) => student._id !== id));
            setMessage("Student deleted successfully!");
        } catch (error) {
            setMessage("Could not connect to the server");
        }
    };

    const handleUpdateStudent = async () => {
   setUpdating(true);

    const { _id, name, age, department, year } = editingStudent;

    if (!name.trim()) {
        setMessage("Student name is required");
        return;
    }

    if (!age || Number(age) < 15 || Number(age) > 100) {
        setMessage("Age must be between 15 and 100");
        return;
    }

    if (!department.trim()) {
        setMessage("Department is required");
        return;
    }

    if (!year || Number(year) < 1 || Number(year) > 6) {
        setMessage("Year must be between 1 and 6");
        return;
    }

    const token = localStorage.getItem("token");

    try {
        const response = await fetch(
            `http://localhost:3000/api/students/${_id}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    name,
                    age: Number(age),
                    department,
                    year: Number(year)
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            setMessage(data.message);
            return;
        }

        setStudents((prevStudents) =>
            prevStudents.map((student) =>
                student._id === _id ? data : student
            )
        );

        setEditingStudent(null);

        setMessage("Student updated successfully!");

    } catch (error) {
    setMessage("Could not connect to the server");
} finally {
    setUpdating(false);
}
};

    useEffect(() => {
        const getStudents = async () => {
            const token = localStorage.getItem("token");

            try {
                const response = await fetch("http://localhost:3000/api/students", {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                });

                const data = await response.json();

                if (!response.ok) {
                    setMessage(data.message || "Failed to load students.");
                    return;
                }

                setStudents(data);
            } catch (error) {
                setMessage("Could not connect to the server");
            } finally {
                setLoading(false);
            }
        };

        getStudents();
    }, []);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, sortOrder]);

    const filteredStudents = students
    .filter((student) => {
        const query = search.trim().toLowerCase();
        const studentName = String(student.name ?? "").toLowerCase();
        const studentDepartment = String(student.department ?? "").toLowerCase();

        return studentName.includes(query) || studentDepartment.includes(query);
    })
    .sort((a, b) => {
        const comparison = String(a.name ?? "").localeCompare(String(b.name ?? ""));

        return sortOrder === "asc" ? comparison : -comparison;
    });

    return (
        <div>
            <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or department"
            />
            <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
            >
                <option value="asc">Name: A → Z</option>
                <option value="desc">Name: Z → A</option>
            </select>

            {message && <p>{message}</p>}

            <form onSubmit={handleCreateStudent}>
                <div>
                    <label>Name</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter student name"
                    />
                </div>

                <div>
                    <label>Age</label>
                    <input
                        type="number"
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="Enter age"
                    />
                </div>

                <div>
                    <label>Department</label>
                    <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Enter department"
                    />
                </div>

                <div>
                    <label>Year</label>
                    <input
                        type="number"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        placeholder="Enter year"
                    />
                </div>

                <button type="submit" disabled={creating}>
                    {creating ? "Adding..." : "Add Student"}
                </button>
            </form>

            {editingStudent && (
                <div>
                    <h2>Edit Student</h2>

                    <input
                        type="text"
                        value={editingStudent.name}
                        onChange={(e) =>
                            setEditingStudent({
                                ...editingStudent,
                                name: e.target.value
                            })
                        }
                        placeholder="Student name"
                    />

                    <input
                        type="number"
                        value={editingStudent.age}
                        onChange={(e) =>
                            setEditingStudent({
                                ...editingStudent,
                                age: e.target.value
                            })
                        }
                        placeholder="Age"
                    />

                    <input
                        type="text"
                        value={editingStudent.department}
                        onChange={(e) =>
                            setEditingStudent({
                                ...editingStudent,
                                department: e.target.value
                            })
                        }
                        placeholder="Department"
                    />

                    <input
                        type="number"
                        value={editingStudent.year}
                        onChange={(e) =>
                            setEditingStudent({
                                ...editingStudent,
                                year: e.target.value
                            })
                        }
                        placeholder="Year"
                    />

                    <button
                        type="button"
                        onClick={handleUpdateStudent}
                        disabled={updating}
                    >
                        {updating ? "Saving..." : "Save Changes"}
                    </button>
                    <button type="button" onClick={() => setEditingStudent(null)}>
                        Cancel
                    </button>
                </div>
            )}

            {loading && <p>Loading students...</p>}

            {!loading && students.length === 0 && <p>No students found.</p>}

            {!loading && students.length > 0 && filteredStudents.length === 0 && (
                <p>No students match your search.</p>
            )}

            {!loading &&
                filteredStudents.length > 0 &&
                filteredStudents
                    .slice((currentPage - 1) * studentsPerPage, currentPage * studentsPerPage)
                    .map((student) => (
                        <div key={student._id}>
                            <h3>{student.name}</h3>

                            <p>Age: {student.age}</p>

                            <p>Department: {student.department}</p>

                            <p>Year: {student.year}</p>

                            <button onClick={() => setEditingStudent(student)}>Edit</button>

                            <button onClick={() => handleDeleteStudent(student._id)}>Delete</button>

                            <hr />
                        </div>
                    ))}

            {!loading && filteredStudents.length > studentsPerPage && (
                <div>
                    <button
                        onClick={() => setCurrentPage((prev) => prev - 1)}
                        disabled={currentPage === 1}
                    >
                        Previous
                    </button>

                    <span>
                        {" "}Page {currentPage} of {Math.ceil(filteredStudents.length / studentsPerPage)}{" "}
                    </span>

                    <button
                        onClick={() => setCurrentPage((prev) => prev + 1)}
                        disabled={
                            currentPage === Math.ceil(filteredStudents.length / studentsPerPage)
                        }
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
}

export default Students;