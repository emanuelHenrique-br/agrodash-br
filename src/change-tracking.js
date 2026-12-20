// Compare with the last accepted observation, not with a failed or missing request.
export function quoteUpdate(previous, patch, checkedAt) {
  if (
    previous.value !== null &&
    previous.reference &&
    Date.parse(patch.reference) < Date.parse(previous.reference)
  ) {
    return {
      ...previous,
      status: "stale",
      checkedAt,
      error:
        "A fonte devolveu uma referência anterior à já recebida. O último dado válido foi preservado.",
    };
  }
  const delta = previous.value === null ? null : patch.value - previous.value;
  return {
    ...previous,
    ...patch,
    previousValue: previous.value,
    previousReference: previous.reference,
    delta,
    changedAt: delta !== null && delta !== 0 ? checkedAt : null,
    checkedAt,
    error: "",
  };
}
