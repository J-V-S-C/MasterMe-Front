// Crisp, non-bouncy hardware-instrument motion presets for MasterMe v4.
// Wrapped in <MotionConfig reducedMotion="user"> at workspace boundaries.

export const LAYOUT_TRANSITION = {
  type: 'spring',
  stiffness: 380,
  damping: 36,
  mass: 0.9,
} as const

export const TAB_TRANSITION = {
  type: 'spring',
  stiffness: 480,
  damping: 40,
} as const

export const PANEL_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1] as const,
} as const

export const CROSSFADE_TRANSITION = {
  duration: 0.16,
  ease: [0.22, 1, 0.36, 1] as const,
} as const
