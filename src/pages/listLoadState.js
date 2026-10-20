export const LIST_LOAD_STATES = Object.freeze({
    LOADING: "loading",
    ERROR: "error",
    EMPTY: "empty",
    READY: "ready"
});

export function deriveListState({ loading = false, error = "", items = [] } = {}) {
    if (loading) return LIST_LOAD_STATES.LOADING;
    if (error) return LIST_LOAD_STATES.ERROR;
    if (!Array.isArray(items)) return LIST_LOAD_STATES.ERROR;
    return items.length === 0 ? LIST_LOAD_STATES.EMPTY : LIST_LOAD_STATES.READY;
}