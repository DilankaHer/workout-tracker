import { formatWorkoutDuration } from '@/lib/format'
import { useTRPC } from '@/integrations/trpc/react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/history')({
  component: HistoryPage, 
  loader: async ({context}) => {
    await context.queryClient.prefetchQuery(
      context.trpc.sessions.history.queryOptions(),
    );
  },
});

function HistoryPage() {
  const trpc = useTRPC()
  const queryClient = useQueryClient()
  const { data: sessions } = useSuspenseQuery(trpc.sessions.history.queryOptions())

  const { mutate: deleteSession, isPending: isDeleting } = useMutation({
    ...trpc.sessions.delete.mutationOptions(),
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: trpc.sessions.history.queryOptions().queryKey 
      })
    },
  })

  const { mutate: clearAll, isPending: isClearing } = useMutation({
    ...trpc.sessions.clearAll.mutationOptions(),
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: trpc.sessions.history.queryOptions().queryKey 
      })
    },
  })

  const handleDeleteSession = (sessionId: number, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (confirm('Are you sure you want to delete this workout session? This cannot be undone.')) {
      deleteSession({ id: sessionId })
    }
  }

  const handleClearAll = () => {
    if (confirm('Are you sure you want to delete all sessions and logs? This cannot be undone.')) {
      clearAll()
    }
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white mb-2">Workout History</h1>
              <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-base">View all your past workout sessions</p>
            </div>
            {sessions.length > 0 && (
              <button
                onClick={handleClearAll}
                disabled={isClearing}
                className="px-3 py-2 text-xs sm:text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isClearing ? 'Clearing...' : 'Clear All Data'}
              </button>
            )}
          </div>
        </div>
        
        <div className="space-y-4">
          {sessions.map((session) => {
            const duration = formatWorkoutDuration(
              new Date(session.createdAt),
              session.completedAt ? new Date(session.completedAt) : null
            )

            return (
              <div
                key={session.id}
                className="block bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 p-3 sm:p-6 hover:shadow-lg transition-all"
              >
                <div className="flex items-center justify-between">
                  <Link
                    to="/workout/$sessionId"
                    params={{ sessionId: String(session.id) }}
                    className="flex-1 hover:opacity-80 transition-opacity"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-base sm:text-xl font-semibold text-slate-900 dark:text-white break-words">
                          {session.template?.name || 'No Template'}
                        </h3>
                        {session.completedAt ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                            Completed
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                            In Progress
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                        <span>
                          {new Date(session.createdAt).toLocaleDateString('en-US', {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                          {duration && ` · ${duration}`}
                        </span>
                        <span>
                          {new Date(session.createdAt).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span>{session.logs.length} sets logged</span>
                      </div>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2 sm:gap-3 ml-0 sm:ml-4 flex-shrink-0">
                    <Link
                      to="/workout/$sessionId"
                      params={{ sessionId: String(session.id) }}
                      className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
                    >
                      →
                    </Link>
                    <button
                      onClick={(e) => handleDeleteSession(session.id, e)}
                      disabled={isDeleting}
                      className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="Delete session"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-5 w-5"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
          
          {sessions.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-500 dark:text-slate-400 text-sm">No workout history yet</p>
              <Link
                to="/templates"
                className="mt-4 inline-block text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
              >
                Start your first workout →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
