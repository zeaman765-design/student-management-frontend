const readOptions = async (request, path) => {
    try {
        const result = await request(path);
        if (!result || !result.response || !result.response.ok || !Array.isArray(result.data)) {
            return [];
        }
        return result.data;
    } catch {
        return [];
    }
};

// Optional dropdown data for the Students page. Denied or failed requests
// leave an empty option list instead of breaking the page.
export async function loadStudentFormOptions({ request, canReadClasses, canReadSections }) {
    const [classes, sections] = await Promise.all([
        canReadClasses ? readOptions(request, "/api/classes") : Promise.resolve([]),
        canReadSections ? readOptions(request, "/api/sections") : Promise.resolve([])
    ]);

    return { classes, sections };
}
