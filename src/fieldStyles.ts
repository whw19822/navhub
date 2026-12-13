// Glass draws its own shadow after the first frame, independently of CSS.
const fieldOptics = {
  shadow: 0, inner: 0, reflection: 0.62, caustic: 0.42, rim: 1, mirror: 0.58,
  refraction: 1.16, frostEdge: 0.55,
}

// Stronger frost beneath form text, with a common tint across the editor and admin panels.
export const dialogSurface = {
  tint: 0.9,
  blur: 22,
  dim: 0.34,
  optics: { frostMix: 1, borderColor: '#ffffff', borderAlpha: 0.72, borderWidth: 1 },
  className: '[--glass-tint:var(--panel)] text-[var(--ink)]!',
}
export const secondaryButton = 'bg-[var(--control)] text-[var(--ink)]'
export const confirmButton = 'bg-[var(--primary)]! text-[var(--on-primary)]!'

export const formField = {
  optics: fieldOptics,
  tint: 0.87,
  blur: 10,
  className: 'form-input w-full shadow-none! [--glass-tint:var(--field)] text-[var(--ink)]!',
}
