/** CSS variable for a project colour slot; values live in styles.css. */
export const colorVar = (slot: number) => `var(--series-${Math.min(slot, 8) + 1})`;
