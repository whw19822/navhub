// Glass draws its own shadow after the first frame, independently of CSS.
export const fieldOptics = {  
  shadow: 0, inner: 0, reflection: 0.62, caustic: 0.42, rim: 1, mirror: 0.58,
  refraction: 1.16, frostEdge: 0.55,
}

export const formField = {
  optics: fieldOptics,
  tint: 0.87,
  blur: 10,
  className: 'form-input w-full shadow-none! [--glass-tint:#ffffff] dark:[--glass-tint:#2b364d]',
}
