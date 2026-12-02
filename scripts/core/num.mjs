// The one number helper of the pure core (Foundry's Math.clamp is not in Node).
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
