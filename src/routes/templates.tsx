import { useTRPC } from '@/integrations/trpc/react';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'

export const Route = createFileRoute('/templates')({
  component: TemplatesPage, 
  loader: async ({context}) => {
    await context.queryClient.prefetchQuery(
      context.trpc.templates.list.queryOptions(),
    );
  },
});

function TemplatesPage() {
  const trpc = useTRPC()
  const navigate = useNavigate()
  const { data: templates } = useSuspenseQuery(trpc.templates.list.queryOptions())

  const { mutate: createSession, isPending } = useMutation({
    ...trpc.sessions.create.mutationOptions(),
    onSuccess: (session) => {
      navigate({ to: '/workout/$sessionId', params: { sessionId: String(session.id) } })
    },
  })

  const handleStartWorkout = (templateId: number) => {
    createSession({ templateId })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 py-4 px-3 sm:py-8 sm:px-4">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 sm:mb-8">
          <Link
            to="/"
            className="inline-flex items-center text-sm sm:text-base text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 mb-4"
          >
            ← Back to Home
          </Link>
          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white mb-2">Workout Templates</h1>
          <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-base">Select a template to start a workout</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {templates.map((template) => (
            <div
              key={template.id}
              className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden"
            >
              <div className="bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-3 sm:px-6 sm:py-4">
                <h2 className="text-base sm:text-xl font-bold text-white break-words">{template.name}</h2>
              </div>
              
              <div className="p-4 sm:p-6">
                <div className="mb-4">
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    {template.exercises.length} exercise{template.exercises.length !== 1 ? 's' : ''}
                  </p>
                </div>
                
                <div className="flex flex-col sm:flex-row gap-2">
                  <Link
                    to="/template/$id"
                    params={{ id: String(template.id) }}
                    className="flex-1 px-3 py-3 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors text-center"
                  >
                    View Details
                  </Link>
                  <button
                    onClick={() => handleStartWorkout(template.id)}
                    disabled={isPending}
                    className="flex-1 px-3 py-3 sm:py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors"
                  >
                    {isPending ? 'Starting...' : 'Start Workout'}
                  </button>
                </div>
              </div>
            </div>
          ))}
          
          {templates.length === 0 && (
            <div className="col-span-full text-center py-12">
              <p className="text-slate-500 dark:text-slate-400 text-sm">No templates available</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
