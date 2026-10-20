const readResult = async (request, path) => {
    try {
        const result = await request(path);
        return result && result.response ? result : null;
    } catch {
        return null;
    }
};

// Sections are required for the page; classes only populate the optional
// selector. A denied or failed classes request must never hide sections.
export async function loadSectionsPageData({ request, canReadClasses }) {
    const [sectionsResult, classesResult] = await Promise.all([
        readResult(request, "/api/sections"),
        canReadClasses ? readResult(request, "/api/classes") : Promise.resolve(null)
    ]);

    const sectionsValid = Boolean(
        sectionsResult && sectionsResult.response.ok && Array.isArray(sectionsResult.data)
    );
    const classesSucceeded = Boolean(
        classesResult && classesResult.response.ok && Array.isArray(classesResult.data)
    );

    return {
        sectionsResult,
        sectionsValid,
        sections: sectionsValid ? sectionsResult.data : [],
        classes: classesSucceeded ? classesResult.data : []
    };
}
