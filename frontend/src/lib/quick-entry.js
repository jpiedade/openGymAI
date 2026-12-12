// In-memory start marker: a Quick plan owns its cardio duration, while the
// native builder still supplies the exercise's own historical speed/incline.
export const QUICK_CARDIO_DURATION = Symbol('quick-cardio-duration')
export const quickCardioInput = cfg => ({ ...cfg, [QUICK_CARDIO_DURATION]: true })
