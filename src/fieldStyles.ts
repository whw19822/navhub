// Glass draws its own shadow after the first frame, independently of CSS.
export const fieldOptics = { shadow: 0 }

export const formField = {
  optics: fieldOptics,
  tint: 0.97,
  blur: 10,
  className: 'w-full shadow-none! [--glass-tint:#ffffff] dark:[--glass-tint:#2b364d]',
}
