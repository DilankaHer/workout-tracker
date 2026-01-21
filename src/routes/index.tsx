import { formatWorkoutDuration } from '@/lib/format'
import { useTRPC } from '@/integrations/trpc/react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router'
import { Link } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: App, 
  loader: async ({context}) => {
    await Promise.all([
      context.queryClient.prefetchQuery(
        context.trpc.templates.list.queryOptions(),
      ),
      context.queryClient.prefetchQuery(
        context.trpc.sessions.history.queryOptions(),
      ),
    ])
  },
});

function App() {
  const trpc = useTRPC()
  const { data: templates } = useSuspenseQuery(trpc.templates.list.queryOptions())
  const { data: sessions } = useSuspenseQuery(trpc.sessions.history.queryOptions())

  const recentSessions = sessions.slice(0, 5)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 py-4 px-3 sm:py-8 sm:px-4">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white mb-2">Workout Tracker</h1>
          <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-base">Manage your templates and track your workout history</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Templates Section */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">Templates</h2>
              <Link
                to="/templates"
                className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-xs sm:text-sm font-medium"
              >
                View All →
              </Link>
            </div>
            <div className="space-y-3">
              {templates.slice(0, 5).map((template) => (
                <Link
                  key={template.id}
                  to="/template/$id"
                  params={{ id: String(template.id) }}
                  className="block bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 p-3 sm:p-4 hover:shadow-lg hover:border-blue-300 dark:hover:border-blue-600 transition-all"
                >
                  <h3 className="text-sm sm:text-lg font-semibold text-slate-900 dark:text-white break-words">
                    {template.name}
                  </h3>
                </Link>
              ))}
              {templates.length === 0 && (
                <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">No templates yet</p>
              )}
            </div>
          </div>

          {/* History Section */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">Recent History</h2>
              <Link
                to="/history"
                className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-xs sm:text-sm font-medium"
              >
                View All →
              </Link>
            </div>
            <div className="space-y-3">
              {recentSessions.map((session) => (
                <Link
                  key={session.id}
                  to="/workout/$sessionId"
                  params={{ sessionId: String(session.id) }}
                  className="block bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 p-3 sm:p-4 hover:shadow-lg hover:border-blue-300 dark:hover:border-blue-600 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-lg font-semibold text-slate-900 dark:text-white break-words">
                        {session.template?.name || 'No Template'}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {new Date(session.createdAt).toLocaleDateString()}
                        {session.completedAt &&
                          ` · ${formatWorkoutDuration(new Date(session.createdAt), new Date(session.completedAt))}`}
                      </p>
                    </div>
                    <div className="text-right">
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
                  </div>
                </Link>
              ))}
              {sessions.length === 0 && (
                <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">No workout history yet</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}