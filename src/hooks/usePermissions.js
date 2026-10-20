import { useCallback, useEffect, useRef, useState } from "react";
import { PERMISSION_STATES, selectPermissionResult } from "../auth/permissions";
import { permissionLoader, permissionSession } from "../auth/permissionStore";

const readToken = () => localStorage.getItem("token");

const initialResult = (token) => ({
    state: token ? PERMISSION_STATES.CHECKING : PERMISSION_STATES.UNAUTHENTICATED,
    permissions: [],
    sourceToken: null
});

export function usePermissions() {
    const token = readToken();
    const [result, setResult] = useState(() => initialResult(token));
    const [attempt, setAttempt] = useState(0);
    const refreshOnNextLoad = useRef(false);

    useEffect(() => {
        let cancelled = false;
        const currentToken = readToken();

        if (!currentToken) {
            return () => { cancelled = true; };
        }

        const refresh = refreshOnNextLoad.current;
        refreshOnNextLoad.current = false;

        permissionLoader.load(currentToken, { refresh }).then((next) => {
            if (cancelled) return;
            if (next.state === PERMISSION_STATES.UNAUTHENTICATED) {
                permissionSession.handleUnauthenticated();
            }
            setResult({ ...next, sourceToken: currentToken });
        });

        return () => { cancelled = true; };
    }, [token, attempt]);

    const retry = useCallback(() => {
        if (!readToken()) {
            setResult({ state: PERMISSION_STATES.UNAUTHENTICATED, permissions: [], sourceToken: null });
            return;
        }

        refreshOnNextLoad.current = true;
        setResult({ state: PERMISSION_STATES.CHECKING, permissions: [], sourceToken: null });
        setAttempt((value) => value + 1);
    }, []);

    const selected = selectPermissionResult({ token, result });

    return { state: selected.state, permissions: selected.permissions, retry };
}
