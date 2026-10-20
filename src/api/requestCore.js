export async function performApiRequest(
    path,
    { method = "GET", body, authenticated = false } = {},
    baseUrl,
    { fetchImpl = fetch, getToken = () => localStorage.getItem("token"), onUnauthenticated = () => {} } = {}
) {
    const headers = {};

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    if (authenticated) {
        const token = getToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
    }

    const requestOptions = { method, headers };
    if (body !== undefined) {
        requestOptions.body = JSON.stringify(body);
    }

    const response = await fetchImpl(`${baseUrl}${path}`, requestOptions);
    const responseBody = await response.text();
    let data;

    if (responseBody.trim() === "") {
        data = {};
    } else {
        try {
            data = JSON.parse(responseBody);
        } catch {
            data = { message: "The server returned an invalid response." };
        }
    }

    if (authenticated && response.status === 401) {
        try {
            onUnauthenticated();
        } catch {
            // Authentication cleanup must never replace the API response.
        }
    }

    return { response, data };
}
