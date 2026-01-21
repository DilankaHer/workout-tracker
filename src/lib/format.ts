export function formatWorkoutDuration(
  createdAt: Date,
  completedAt: Date | null
): string | null {
  if (!completedAt) return null
  const totalSeconds = Math.floor((completedAt.getTime() - createdAt.getTime()) / 1000)
  if (totalSeconds >= 3600) {
    const h = Math.floor(totalSeconds / 3600)
    const m = Math.floor((totalSeconds % 3600) / 60)
    return m > 0 ? `${h}hr ${m}min` : `${h}hr`
  }
  if (totalSeconds >= 60) {
    const m = Math.floor(totalSeconds / 60)
    const s = totalSeconds % 60
    return s > 0 ? `${m}min ${s}s` : `${m}min`
  }
  return `${totalSeconds}s`
}
