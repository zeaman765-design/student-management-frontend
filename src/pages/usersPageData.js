const readResult = async (request, path, options) => {
    try {
        const result = await request(path, options);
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
            currentUserId: null,
            error: "A valid request function is required."
        };
    }

    const [usersResult, profileResult] = await Promise.all([
        readResult(request, "/api/users/admin", { authenticated: true }),
        readResult(request, "/api/users/profile", { authenticated: true })
    ]);

    if (!usersResult) {
        return {
            usersResult: null,
            usersValid: false,
            users: [],
            currentUserId: null,
            error: "Could not connect to the server."
        };
    }

    if (!usersResult.response.ok) {
        return {
            usersResult,
            usersValid: false,
            users: [],
            currentUserId: null,
            error: usersResult.data?.message || "Failed to load users."
        };
    }

    if (!Array.isArray(usersResult.data?.users)) {
        return {
            usersResult,
            usersValid: false,
            users: [],
            currentUserId: null,
            error: "The server returned an invalid users response."
        };
    }

    const currentUserId = profileResult &&
        profileResult.response &&
        profileResult.response.ok &&
        profileResult.data?.user?._id
        ? String(profileResult.data.user._id)
        : null;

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
        currentUserId,
        error: ""
    };
}

export async function deleteUserAccount({ request, userId } = {}) {
    if (typeof request !== "function") {
        return {
            ok: false,
            message: "A valid request function is required."
        };
    }

    if (!userId || typeof userId !== "string" || !userId.trim()) {
        return {
            ok: false,
            message: "User ID is required."
        };
    }

    const trimmedId = userId.trim();

    let result;
    try {
        result = await request(`/api/users/${encodeURIComponent(trimmedId)}`, {
            method: "DELETE",
            authenticated: true
        });
    } catch {
        return {
            ok: false,
            message: "Could not connect to the server."
        };
    }

    if (!result || !result.response) {
        return {
            ok: false,
            message: "Could not connect to the server."
        };
    }

    if (!result.response.ok) {
        const message = result.data?.message;
        if (result.response.status === 503) {
            return {
                ok: false,
                status: 503,
                message: message || "The operation outcome could not be confirmed. Check the record before retrying."
            };
        }
        return {
            ok: false,
            status: result.response.status,
            message: message || "Failed to delete user."
        };
    }

    return {
        ok: true,
        status: result.response.status,
        message: result.data?.message || "User deleted successfully."
    };
}
