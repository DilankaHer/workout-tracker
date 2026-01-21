import { formatWorkoutDuration } from '@/lib/format'
import { useTRPC } from '@/integrations/trpc/react';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react';

export const Route = createFileRoute('/workout/$sessionId')({
  component: WorkoutPage, 
  loader: async ({context, params}) => {
    await Promise.all([
      context.queryClient.prefetchQuery(
        context.trpc.sessions.getById.queryOptions({ id: Number(params.sessionId) }),
      ),
    ])
  },
});

function WorkoutPage() {
  const { sessionId } = Route.useParams()
  const navigate = useNavigate()
  const trpc = useTRPC()
  const queryClient = useQueryClient()
  const { data: session } = useSuspenseQuery(
    trpc.sessions.getById.queryOptions({ id: Number(sessionId) })
  )

  const [elapsedTime, setElapsedTime] = useState(0)
  // Track checked sets: key is "exerciseId-setNumber", value is { reps, weight }
  const [checkedSets, setCheckedSets] = useState<Map<string, { reps: number; weight: number | null }>>(new Map())
  const [showUpdateTemplateModal, setShowUpdateTemplateModal] = useState(false)

  const { mutate: completeSession, isPending: isCompleting } = useMutation({
    ...trpc.sessions.complete.mutationOptions(),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: trpc.sessions.getById.queryOptions({ id: Number(sessionId) }).queryKey 
      })
      queryClient.invalidateQueries({ 
        queryKey: trpc.sessions.history.queryOptions().queryKey 
      })
      if (variables?.updateTemplate && variables?.templateId) {
        queryClient.invalidateQueries({ queryKey: trpc.templates.list.queryOptions().queryKey })
        queryClient.invalidateQueries({
          queryKey: trpc.templates.getById.queryOptions({ id: variables.templateId }).queryKey,
        })
      }
      navigate({ to: '/history' })
    },
  })

  const { mutate: cancelSession, isPending: isCancelling } = useMutation({
    ...trpc.sessions.delete.mutationOptions(),
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: trpc.sessions.history.queryOptions().queryKey 
      })
      navigate({ to: '/history' })
    },
  })

  const { mutate: performAgain, isPending: isPerformingAgain } = useMutation({
    ...trpc.sessions.create.mutationOptions(),
    onSuccess: (newSession) => {
      queryClient.invalidateQueries({ queryKey: trpc.sessions.history.queryOptions().queryKey })
      navigate({ to: '/workout/$sessionId', params: { sessionId: String(newSession.id) } })
    },
  })

  const handleCancelWorkout = () => {
    if (confirm('Are you sure you want to cancel this workout? All progress will be lost.')) {
      cancelSession({ id: Number(sessionId) })
    }
  }

  const doComplete = (updateTemplate: boolean) => {
    setShowUpdateTemplateModal(false)
    const checkedSetsArray = Array.from(checkedSets.entries()).map(([key, value]) => {
      const [exerciseId, setNumber] = key.split('-').map(Number)
      return {
        exerciseId,
        setNumber,
        reps: value.reps,
        weight: value.weight,
      }
    })
    completeSession({
      id: Number(sessionId),
      checkedSets: checkedSetsArray,
      updateTemplate,
      templateId: updateTemplate ? template.id : undefined,
    })
  }

  // Timer effect
  useEffect(() => {
    if (!session || session.completedAt) return

    const startTime = new Date(session.createdAt).getTime()
    const updateTimer = () => {
      const now = Date.now()
      setElapsedTime(Math.floor((now - startTime) / 1000))
    }

    updateTimer()
    const interval = setInterval(updateTimer, 1000)

    return () => clearInterval(interval)
  }, [session])

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (!session || !session.template) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 py-4 px-3 sm:py-8 sm:px-4">
        <div className="max-w-4xl mx-auto">
          <p className="text-slate-600 dark:text-slate-400">Session not found</p>
        </div>
      </div>
    )
  }

  const template = session.template
  const existingLogs = session.logs

  return (
    <>
      <style>{`
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type="number"] {
          -moz-appearance: textfield;
        }
      `}</style>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 py-4 px-3 sm:py-8 sm:px-4">
        <div className="max-w-4xl mx-auto">
          <Link
            to="/"
            className="inline-flex items-center text-sm sm:text-base text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 mb-4 sm:mb-6"
          >
            ← Back to Home
          </Link>
          
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 px-3 py-2.5 sm:px-6 sm:py-4">
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                <h1 className="text-lg sm:text-2xl md:text-3xl font-bold text-white break-words pr-0 sm:pr-4">
                  {template.name}
                  {session.completedAt &&
                    ` - ${formatWorkoutDuration(new Date(session.createdAt), new Date(session.completedAt))}`}
                </h1>
                {!session.completedAt && (
                  <div className="text-white text-lg sm:text-2xl font-mono font-bold flex-shrink-0">
                    {formatTime(elapsedTime)}
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-4 sm:p-6 space-y-4">
              {template.exercises.map((templateExercise) => (
                <ExerciseSection
                  key={templateExercise.id}
                  templateExercise={templateExercise}
                  existingLogs={existingLogs}
                  templateId={template.id}
                  sessionId={Number(sessionId)}
                  checkedSets={checkedSets}
                  setCheckedSets={setCheckedSets}
                  isCompleted={!!session.completedAt}
                />
              ))}
            </div>

            {!session.completedAt && (
              <div className="px-4 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
                <button
                  onClick={handleCancelWorkout}
                  disabled={isCancelling}
                  className="w-full px-4 py-3 text-sm sm:text-base bg-red-600 hover:bg-red-700 disabled:bg-red-400 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                >
                  {isCancelling && (
                    <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
                  )}
                  {isCancelling ? 'Cancelling...' : 'Cancel Workout'}
                </button>
                <button
                  onClick={() => setShowUpdateTemplateModal(true)}
                  disabled={isCompleting || checkedSets.size === 0}
                  className="w-full px-4 py-3 text-sm sm:text-base bg-green-600 hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                >
                  {isCompleting && (
                    <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
                  )}
                  {isCompleting ? 'Completing...' : `Complete Workout (${checkedSets.size} sets)`}
                </button>
              </div>
            )}

            {session.completedAt && (
              <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 bg-green-50 dark:bg-green-900/20 space-y-3">
                <p className="text-center text-sm sm:text-base text-green-700 dark:text-green-300 font-medium">
                  ✓ Workout completed on {new Date(session.completedAt).toLocaleString()}
                </p>
                <button
                  onClick={() => performAgain({ templateId: template.id })}
                  disabled={isPerformingAgain}
                  className="w-full px-4 py-3 text-sm sm:text-base bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                >
                  {isPerformingAgain && (
                    <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
                  )}
                  {isPerformingAgain ? 'Starting...' : 'Perform Again'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showUpdateTemplateModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setShowUpdateTemplateModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-t-xl sm:rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-4 sm:p-6 max-w-md w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white mb-2">
              Update template?
            </h3>
            <p className="text-xs sm:text-base text-slate-600 dark:text-slate-400 mb-4 sm:mb-6">
              Do you want to update &quot;{template.name}&quot; with today&apos;s performed values?
              This will permanently set the target reps and weight for each set to what you logged.
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => doComplete(true)}
                disabled={isCompleting}
                className="w-full px-3 py-2.5 sm:py-3 text-sm sm:text-base bg-green-600 hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
              >
                {isCompleting && (
                  <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
                )}
                {isCompleting ? 'Completing...' : 'Yes, update template'}
              </button>
              <button
                onClick={() => doComplete(false)}
                disabled={isCompleting}
                className="w-full px-3 py-2.5 sm:py-3 text-sm sm:text-base bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
              >
                {isCompleting && (
                  <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
                )}
                {isCompleting ? 'Completing...' : 'No, just complete'}
              </button>
              <button
                onClick={() => setShowUpdateTemplateModal(false)}
                disabled={isCompleting}
                className="w-full px-3 py-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function ExerciseSection({
  templateExercise,
  existingLogs,
  templateId,
  sessionId,
  checkedSets,
  setCheckedSets,
  isCompleted,
}: {
  templateExercise: {
    id: number
    exerciseId: number
    order: number
    exercise: { id: number; name: string }
    sets: Array<{ id: number; setNumber: number; targetWeight: number; targetReps: number }>
  }
  existingLogs: Array<{ exerciseId: number; setNumber: number; reps: number; weight: number | null }>
  templateId: number
  sessionId: number
  checkedSets: Map<string, { reps: number; weight: number | null }>
  setCheckedSets: React.Dispatch<React.SetStateAction<Map<string, { reps: number; weight: number | null }>>>
  isCompleted: boolean
}) {
  const gridCols = isCompleted ? 'grid-cols-3' : 'grid-cols-5'
  const minWidth = isCompleted ? 'min-w-[200px]' : 'min-w-[260px]'
  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 sm:p-4 bg-slate-50 dark:bg-slate-900/50">
      <div className="flex items-center gap-2 mb-2 sm:mb-3">
        <span className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-blue-500 text-white text-[10px] sm:text-xs font-semibold flex-shrink-0">
          {templateExercise.order}
        </span>
        <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white break-words min-w-0">
          {templateExercise.exercise.name}
        </h3>
      </div>
      
      {templateExercise.sets.length > 0 && (
        <div className="overflow-x-auto scroll-touch">
          <div className={`space-y-1.5 sm:space-y-2 ${minWidth}`}>
            <div className="border border-transparent px-1.5 pt-1.5 pb-1.5 sm:px-2 sm:pt-2 sm:pb-2">
              <div className={`grid ${gridCols} gap-1.5 sm:gap-3 text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide`}>
                <div className="text-center">Set</div>
                {!isCompleted && <div className="text-center"><span className="sm:hidden">Prev</span><span className="hidden sm:inline">Previous</span></div>}
                <div className="text-center"><span className="sm:hidden">kg</span><span className="hidden sm:inline">Weight (kg)</span></div>
                <div className="text-center">Reps</div>
                {!isCompleted && <div className="text-center"><span className="sm:hidden">✓</span><span className="hidden sm:inline">Done</span></div>}
              </div>
            </div>
            {templateExercise.sets.map((set) => {
            const existingLog = existingLogs.find(
              log => log.exerciseId === templateExercise.exerciseId && log.setNumber === set.setNumber
            )
            return (
              <SetRow
                key={set.id}
                set={set}
                templateId={templateId}
                exerciseId={templateExercise.exerciseId}
                sessionId={sessionId}
                existingLog={existingLog}
                checkedSets={checkedSets}
                setCheckedSets={setCheckedSets}
                isCompleted={isCompleted}
              />
            )
          })}
          </div>
        </div>
      )}
    </div>
  )
}

function SetRow({
  set,
  templateId,
  exerciseId,
  sessionId,
  existingLog,
  checkedSets,
  setCheckedSets,
  isCompleted,
}: {
  set: { id: number; setNumber: number; targetWeight: number; targetReps: number }
  templateId: number
  exerciseId: number
  sessionId: number
  existingLog?: { reps: number; weight: number | null }
  checkedSets: Map<string, { reps: number; weight: number | null }>
  setCheckedSets: React.Dispatch<React.SetStateAction<Map<string, { reps: number; weight: number | null }>>>
  isCompleted: boolean
}) {
  const trpc = useTRPC()
  const { data: previousLog } = useQuery({
    ...trpc.sessions.getPrevious.queryOptions({
      templateId,
      exerciseId,
      setNumber: set.setNumber,
    }),
    enabled: !isCompleted,
  })

  const initialWeight = existingLog?.weight ?? set.targetWeight
  const initialReps = existingLog?.reps ?? set.targetReps

  const [weight, setWeight] = useState(initialWeight?.toString() ?? set.targetWeight.toString())
  const [reps, setReps] = useState(initialReps.toString())

  const setKey = `${exerciseId}-${set.setNumber}`
  const isChecked = !isCompleted && checkedSets.has(setKey)

  useEffect(() => {
    setWeight(initialWeight?.toString() ?? set.targetWeight.toString())
    setReps(initialReps.toString())
  }, [initialWeight, initialReps, set.targetWeight])

  const handleWeightBlur = () => {
    const numValue = weight === '' ? null : Number(weight)
    if (numValue !== null && (isNaN(numValue) || numValue < 0)) {
      setWeight(initialWeight?.toString() ?? set.targetWeight.toString())
    } else {
      // Update checked set if it's checked
      if (isChecked) {
        setCheckedSets((prev) => {
          const newMap = new Map(prev)
          newMap.set(setKey, {
            reps: Number(reps) || 0,
            weight: numValue,
          })
          return newMap
        })
      }
    }
  }

  const handleRepsBlur = () => {
    const numValue = Number(reps)
    if (isNaN(numValue) || numValue < 0) {
      setReps(initialReps.toString())
    } else {
      // Update checked set if it's checked
      if (isChecked) {
        setCheckedSets((prev) => {
          const newMap = new Map(prev)
          newMap.set(setKey, {
            reps: numValue,
            weight: weight === '' ? null : Number(weight),
          })
          return newMap
        })
      }
    }
  }

  // Update checked set when weight/reps change if already checked
  useEffect(() => {
    if (isChecked) {
      const currentWeight = weight === '' ? null : Number(weight)
      const currentReps = Number(reps)
      if (!isNaN(currentReps) && currentReps >= 0) {
        setCheckedSets((prev) => {
          const newMap = new Map(prev)
          const existing = newMap.get(setKey)
          const newWeight = currentWeight !== null && !isNaN(currentWeight) && currentWeight >= 0 ? currentWeight : null
          // Only update if values actually changed
          if (!existing || existing.reps !== currentReps || existing.weight !== newWeight) {
            newMap.set(setKey, {
              reps: currentReps,
              weight: newWeight,
            })
            return newMap
          }
          return prev
        })
      }
    }
  }, [weight, reps, isChecked, setKey])

  const handleWeightKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur()
    }
  }

  const handleRepsKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur()
    }
  }

  const handleCheckboxChange = (checked: boolean) => {
    setCheckedSets((prev) => {
      const newMap = new Map(prev)
      if (checked) {
        // Add to checked sets with current weight/reps values
        newMap.set(setKey, {
          reps: Number(reps) || 0,
          weight: weight === '' ? null : Number(weight),
        })
      } else {
        // Remove from checked sets
        newMap.delete(setKey)
      }
      return newMap
    })
  }

  const previousDisplay = previousLog
    ? `${previousLog.weight ?? 0}kg × ${previousLog.reps}`
    : '—'

  const gridCols = isCompleted ? 'grid-cols-3' : 'grid-cols-5'
  return (
    <div className={`grid ${gridCols} gap-1.5 sm:gap-3 items-center bg-white dark:bg-slate-800 rounded-md p-1.5 sm:p-2 border transition-colors ${
      isChecked 
        ? 'border-green-500 dark:border-green-600 bg-green-50 dark:bg-green-900/20' 
        : 'border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600'
    }`}>
      <div className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 text-center">
        {set.setNumber}
      </div>
      {!isCompleted && (
        <div className="text-[10px] sm:text-sm text-slate-500 dark:text-slate-400 text-center truncate">
          {previousDisplay}
        </div>
      )}
      <input
        type="number"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={handleWeightBlur}
        onKeyDown={handleWeightKeyDown}
        min="0"
        step="0.5"
        readOnly={isCompleted}
        className="w-full px-1.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all read-only:opacity-90 read-only:cursor-default"
        placeholder="0"
      />
      <input
        type="number"
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        onBlur={handleRepsBlur}
        onKeyDown={handleRepsKeyDown}
        min="0"
        readOnly={isCompleted}
        className="w-full px-1.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all read-only:opacity-90 read-only:cursor-default"
        placeholder="0"
      />
      {!isCompleted && (
        <div className="flex justify-center">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={(e) => handleCheckboxChange(e.target.checked)}
            className="w-4 h-4 sm:w-5 sm:h-5 text-green-600 bg-white border-slate-300 rounded focus:ring-green-500 dark:bg-slate-700 dark:border-slate-600 dark:focus:ring-green-500 cursor-pointer flex-shrink-0"
          />
        </div>
      )}
    </div>
  )
}
