/**
 * Interpret current and legacy label offsets in canvas pixels.
 * @module
 */

/**
 * Read pixel offsets, retaining the displacement of legacy space-count flags.
 * Explicit zero offsets restore automatic positioning without rewriting old notes.
 * @param {Record<string, unknown>} [flags] - Saved Pin Cushion flags from the note document.
 * @returns {{x: number, y: number}}
 */
export function getLabelOffsets(flags = {}) {
  const axis = (key, legacy) => {
    const value = flags[key];
    if (value !== "" && value != null && Number.isFinite(Number(value))) return Number(value);
    const converted = -5 * Number(flags[legacy]);
    return Number.isFinite(converted) ? converted : 0;
  };
  return {
    x: axis("labelOffsetX", "numberWsSuffixOnNameplate"),
    y: axis("labelOffsetY", "numberHsSuffixOnNameplate"),
  };
}
