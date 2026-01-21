import { useTRPC } from '@/integrations/trpc/react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react';

export const Route = createFileRoute('/template/$id')({
  component: TemplateDetail, 
  loader: async ({context, params}) => {
    await context.queryClient.prefetchQuery(
      context.trpc.templates.getById.queryOptions({ id: Number(params.id) }),
    );
  },
});

function TemplateDetail() {
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const trpc = useTRPC()
  const queryClient = useQueryClient()
  const { data: template } = useSuspenseQuery(
    trpc.templates.getById.queryOptions({ id: Number(id) })
  )

  const { mutate: createSession, isPending: isCreatingSession } = useMutation({
    ...trpc.sessions.create.mutationOptions(),
    onSuccess: (session) => {
      navigate({ to: '/workout/$sessionId', params: { sessionId: String(session.id) } })
    },
  })

  const { mutate: updateSet } = useMutation({
    ...trpc.sets.update.mutationOptions(),
    onSuccess: () => {
      // Invalidate and refetch template to get updated data
      queryClient.invalidateQueries({ 
        queryKey: trpc.templates.getById.queryOptions({ id: Number(id) }).queryKey 
      })
    },
  })

  const handleStartWorkout = () => {
    createSession({ templateId: Number(id) })
  }

  const handleWeightChange = (setId: number, currentReps: number, newWeight: number) => {
    const weight = Number(newWeight)
    if (!isNaN(weight) && weight >= 0) {
      updateSet({
        setId,
        targetWeight: weight,
        targetReps: currentReps,
      })
    }
  }

  const handleRepsChange = (setId: number, currentWeight: number, newReps: number) => {
    const reps = Number(newReps)
    if (!isNaN(reps) && reps >= 0) {
      updateSet({
        setId,
        targetWeight: currentWeight,
        targetReps: reps,
      })
    }
  }

  if (!template) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 py-4 px-3 sm:py-8 sm:px-4">
        <div className="max-w-4xl mx-auto">
          <p className="text-slate-600 dark:text-slate-400">Template not found</p>
        </div>
      </div>
    )
  }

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
            ← Back to Templates
          </Link>
          
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h1 className="text-lg sm:text-2xl md:text-3xl font-bold text-white break-words">{template.name}</h1>
                <button
                  onClick={handleStartWorkout}
                  disabled={isCreatingSession}
                  className="w-full sm:w-auto px-4 py-3 sm:py-2 text-sm sm:text-base bg-white text-blue-600 font-semibold rounded-lg hover:bg-blue-50 disabled:bg-slate-200 disabled:cursor-not-allowed transition-colors flex-shrink-0 inline-flex items-center justify-center gap-2"
                >
                  {isCreatingSession && (
                    <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-hidden />
                  )}
                  {isCreatingSession ? 'Starting...' : 'Start Workout'}
                </button>
              </div>
            </div>
            
            <div className="p-4 sm:p-6 space-y-4">
              {template.exercises.map((templateExercise) => (
                <div
                  key={templateExercise.id}
                  className="border border-slate-200 dark:border-slate-700 rounded-lg p-3 sm:p-4 bg-slate-50 dark:bg-slate-900/50"
                >
                  <div className="flex items-center gap-2 mb-2 sm:mb-3">
                    <span className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-blue-500 text-white text-[10px] sm:text-xs font-semibold flex-shrink-0">
                      {templateExercise.order}
                    </span>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white break-words min-w-0">
                      {templateExercise.exercise.name}
                    </h3>
                  </div>
                  
                  {templateExercise.sets.length > 0 && (
                    <div className="space-y-1.5 sm:space-y-2 overflow-x-auto scroll-touch">
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-3 text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide min-w-[160px]">
                        <div className="text-center">Set</div>
                        <div className="text-center"><span className="sm:hidden">kg</span><span className="hidden sm:inline">Weight (kg)</span></div>
                        <div className="text-center">Reps</div>
                      </div>
                      {templateExercise.sets.map((set) => (
                        <SetRow
                          key={set.id}
                          set={set}
                          onWeightChange={(newWeight) => handleWeightChange(set.id, set.targetReps, newWeight)}
                          onRepsChange={(newReps) => handleRepsChange(set.id, set.targetWeight, newReps)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function SetRow({
  set,
  onWeightChange,
  onRepsChange,
}: {
  set: { id: number; setNumber: number; targetWeight: number; targetReps: number }
  onWeightChange: (value: number) => void
  onRepsChange: (value: number) => void
}) {
  const [weight, setWeight] = useState(set.targetWeight.toString())
  const [reps, setReps] = useState(set.targetReps.toString())

  // Sync local state when set data changes (after mutation)
  useEffect(() => {
    setWeight(set.targetWeight.toString())
    setReps(set.targetReps.toString())
  }, [set.targetWeight, set.targetReps])

  const handleWeightBlur = () => {
    const numValue = Number(weight)
    if (isNaN(numValue) || numValue < 0) {
      setWeight(set.targetWeight.toString())
    } else {
      onWeightChange(numValue)
    }
  }

  const handleRepsBlur = () => {
    const numValue = Number(reps)
    if (isNaN(numValue) || numValue < 0) {
      setReps(set.targetReps.toString())
    } else {
      onRepsChange(numValue)
    }
  }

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

  return (
    <div className="grid grid-cols-3 gap-1.5 sm:gap-3 items-center bg-white dark:bg-slate-800 rounded-md p-1.5 sm:p-2 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 transition-colors min-w-[160px]">
      <div className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 text-center">
        {set.setNumber}
      </div>
      <input
        type="number"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={handleWeightBlur}
        onKeyDown={handleWeightKeyDown}
        min="0"
        step="0.5"
        className="w-full px-1.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
        placeholder="0"
      />
      <input
        type="number"
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        onBlur={handleRepsBlur}
        onKeyDown={handleRepsKeyDown}
        min="0"
        className="w-full px-1.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
        placeholder="0"
      />
    </div>
  )
}
