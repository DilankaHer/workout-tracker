import { z } from 'zod'

import { createTRPCRouter, publicProcedure } from './init'

import type { TRPCRouterRecord } from '@trpc/server'
import { prisma } from '../prisma/client'

const templatesRouter = {
  list: publicProcedure.query(async () => {
    return prisma.template.findMany({
      include: {
        exercises: {
          include: {
            exercise: true,
            sets: {
              orderBy: {
                setNumber: 'asc',
              },
            },
          },
          orderBy: {
            order: 'asc',
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })
  }),
  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      return prisma.template.findUnique({
        where: { id: input.id },
        include: {
          exercises: {
            include: {
              exercise: true,
              sets: {
                orderBy: {
                  setNumber: 'asc',
                },
              },
            },
            orderBy: {
              order: 'asc',
            },
          },
        },
      })
    }),
} satisfies TRPCRouterRecord

const setsRouter = {
  update: publicProcedure
    .input(
      z.object({
        setId: z.number(),
        targetWeight: z.number(),
        targetReps: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      return prisma.set.update({
        where: { id: input.setId },
        data: {
          targetWeight: input.targetWeight,
          targetReps: input.targetReps,
        },
      })
    }),
} satisfies TRPCRouterRecord

const sessionsRouter = {
  create: publicProcedure
    .input(z.object({ templateId: z.number() }))
    .mutation(async ({ input }) => {
      const session = await prisma.session.create({
        data: {
          templateId: input.templateId,
        },
        include: {
          template: {
            include: {
              exercises: {
                include: {
                  exercise: true,
                  sets: {
                    orderBy: {
                      setNumber: 'asc',
                    },
                  },
                },
                orderBy: {
                  order: 'asc',
                },
              },
            },
          },
        },
      })
      return session
    }),
  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      return prisma.session.findUnique({
        where: { id: input.id },
        include: {
          template: {
            include: {
              exercises: {
                include: {
                  exercise: true,
                  sets: {
                    orderBy: {
                      setNumber: 'asc',
                    },
                  },
                },
                orderBy: {
                  order: 'asc',
                },
              },
            },
          },
          logs: {
            include: {
              exercise: true,
            },
            orderBy: [
              { exerciseId: 'asc' },
              { setNumber: 'asc' },
            ],
          },
        },
      })
    }),
  logSet: publicProcedure
    .input(
      z.object({
        sessionId: z.number(),
        exerciseId: z.number(),
        setNumber: z.number(),
        reps: z.number(),
        weight: z.number().nullable(),
      })
    )
    .mutation(async ({ input }) => {
      // Check if log already exists for this session/exercise/set
      const existingLog = await prisma.log.findFirst({
        where: {
          sessionId: input.sessionId,
          exerciseId: input.exerciseId,
          setNumber: input.setNumber,
        },
      })

      if (existingLog) {
        // Update existing log
        return prisma.log.update({
          where: { id: existingLog.id },
          data: {
            reps: input.reps,
            weight: input.weight,
          },
        })
      } else {
        // Create new log
        return prisma.log.create({
          data: {
            sessionId: input.sessionId,
            exerciseId: input.exerciseId,
            setNumber: input.setNumber,
            reps: input.reps,
            weight: input.weight,
          },
        })
      }
    }),
  complete: publicProcedure
    .input(
      z.object({
        id: z.number(),
        checkedSets: z.array(
          z.object({
            exerciseId: z.number(),
            setNumber: z.number(),
            reps: z.number(),
            weight: z.number().nullable(),
          })
        ),
        updateTemplate: z.boolean().optional(),
        templateId: z.number().optional(),
      })
    )
    .mutation(async ({ input }) => {
      // Clear existing logs for this session
      await prisma.log.deleteMany({
        where: { sessionId: input.id },
      })

      // Create logs only for checked sets
      if (input.checkedSets.length > 0) {
        await prisma.log.createMany({
          data: input.checkedSets.map((set) => ({
            sessionId: input.id,
            exerciseId: set.exerciseId,
            setNumber: set.setNumber,
            reps: set.reps,
            weight: set.weight,
          })),
        })
      }

      // Mark session as completed
      const session = await prisma.session.update({
        where: { id: input.id },
        data: {
          completedAt: new Date(),
        },
      })

      // Optionally update the template's set targets with the performed values
      if (input.updateTemplate && input.templateId && input.checkedSets.length > 0) {
        const pairs = new Set(input.checkedSets.map((s) => `${s.exerciseId}-${s.setNumber}`))
        const updateMap = new Map(
          input.checkedSets.map((s) => [
            `${s.exerciseId}-${s.setNumber}`,
            { targetReps: s.reps, targetWeight: Math.round(s.weight ?? 0) },
          ])
        )
        const setsToUpdate = await prisma.set.findMany({
          where: {
            templateExercise: {
              templateId: input.templateId,
              exerciseId: { in: [...new Set(input.checkedSets.map((s) => s.exerciseId))] },
            },
            setNumber: { in: [...new Set(input.checkedSets.map((s) => s.setNumber))] },
          },
          select: { id: true, setNumber: true, templateExercise: { select: { exerciseId: true } } },
        })
        const toUpdate = setsToUpdate.filter(
          (set) => pairs.has(`${set.templateExercise.exerciseId}-${set.setNumber}`)
        )
        await Promise.all(
          toUpdate.map((set) => {
            const key = `${set.templateExercise.exerciseId}-${set.setNumber}`
            const data = updateMap.get(key)!
            return prisma.set.update({
              where: { id: set.id },
              data: { targetReps: data.targetReps, targetWeight: data.targetWeight },
            })
          })
        )
      }

      return session
    }),
  clearLogs: publicProcedure
    .input(z.object({ sessionId: z.number() }))
    .mutation(async ({ input }) => {
      await prisma.log.deleteMany({
        where: { sessionId: input.sessionId },
      })
      return { success: true }
    }),
  history: publicProcedure.query(async () => {
    return prisma.session.findMany({
      include: {
        template: true,
        logs: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })
  }),
  getPrevious: publicProcedure
    .input(
      z.object({
        templateId: z.number(),
        exerciseId: z.number(),
        setNumber: z.number(),
      })
    )
    .query(async ({ input }) => {
      // Find most recent completed session with same templateId
      const previousSession = await prisma.session.findFirst({
        where: {
          templateId: input.templateId,
          completedAt: { not: null },
        },
        orderBy: {
          completedAt: 'desc',
        },
        include: {
          logs: {
            where: {
              exerciseId: input.exerciseId,
              setNumber: input.setNumber,
            },
            take: 1,
          },
        },
      })

      if (previousSession && previousSession.logs.length > 0) {
        return previousSession.logs[0]
      }
      return null
    }),
  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      // Delete logs first (due to foreign key constraint)
      await prisma.log.deleteMany({
        where: { sessionId: input.id },
      })
      // Then delete the session
      await prisma.session.delete({
        where: { id: input.id },
      })
      return { success: true }
    }),
  clearAll: publicProcedure.mutation(async () => {
    // Delete all logs first (due to foreign key constraint)
    await prisma.log.deleteMany({})
    // Then delete all sessions
    await prisma.session.deleteMany({})
    return { success: true }
  }),
} satisfies TRPCRouterRecord

export const trpcRouter = createTRPCRouter({
  templates: templatesRouter,
  sets: setsRouter,
  sessions: sessionsRouter,
})
export type TRPCRouter = typeof trpcRouter
