const readResult = async (request, path) => {
    try {
        const result = await request(path);
        return result && result.response ? result : null;
    } catch {
        return null;
    }
};

export async function loadUsersPageData({ request } = {}) {
    if (typeof request !== "function") {
        return {
            usersResult: null,
            usersValid: false,
            users: [],
            error: "A valid request function is required."
        };
    }

    const usersResult = await readResult(request, "/api/users/admin");

    if (!usersResult) {
        return {
            usersResult: null,
            usersValid: false,
            users: [],
            error: "Could not connect to the server."
        };
    }

    if (!usersResult.response.ok) {
        return {
            usersResult,
            usersValid: false,
            users: [],
            error: usersResult.data?.message || "Failed to load users."
        };
    }

    if (!Array.isArray(usersResult.data?.users)) {
        return {
            usersResult,
            usersValid: false,
            users: [],
            error: "The server returned an invalid users response."
        };
    }

    const users = usersResult.data.users.map((u) => ({
        _id: String(u?._id ?? ""),
        name: String(u?.name ?? "Unknown"),
        email: String(u?.email ?? ""),
        role: String(u?.role ?? "user")
    }));

    return {
        usersResult,
        usersValid: true,
        users,
        error: ""
    };
}
