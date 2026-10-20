import assert from "node:assert/strict";
import test from "node:test";
import { LIST_LOAD_STATES, deriveListState } from "../src/pages/listLoadState.js";

test("loading state takes precedence while a request is in flight", () => {
    assert.equal(deriveListState({ loading: true, error: "", items: [] }), LIST_LOAD_STATES.LOADING);
    assert.equal(deriveListState({ loading: true, error: "failed", items: [1] }), LIST_LOAD_STATES.LOADING);
});

test("an error state is never rendered as an empty list", () => {
    assert.equal(deriveListState({ loading: false, error: "Failed to load", items: [] }), LIST_LOAD_STATES.ERROR);
    assert.equal(deriveListState({ loading: false, error: "Failed to load", items: [1] }), LIST_LOAD_STATES.ERROR);
});

test("a successful response with zero records is the empty state", () => {
    assert.equal(deriveListState({ loading: false, error: "", items: [] }), LIST_LOAD_STATES.EMPTY);
});

test("a successful response with records is the ready state", () => {
    assert.equal(deriveListState({ loading: false, error: "", items: [{ id: 1 }] }), LIST_LOAD_STATES.READY);
});

test("a non-array payload is treated as an error state", () => {
    assert.equal(deriveListState({ loading: false, error: "", items: { message: "unexpected" } }), LIST_LOAD_STATES.ERROR);
    assert.equal(deriveListState({ loading: false, error: "", items: null }), LIST_LOAD_STATES.ERROR);
});