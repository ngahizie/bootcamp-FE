import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import {
  createWalkInBooking,
  getAdminBookings,
  queryKeys,
  updateBookingStatus,
  type AdminBooking,
  type AdminBookingStatusFilter,
  type AdminBookingsResponse,
  type BookingStatus,
  type CreateWalkInRequest,
  type DailySummary,
  type UpdateBookingStatusRequest,
} from '@/api'

export const ADMIN_BOOKINGS_POLL_INTERVAL_MS = 30_000

export interface UpdateBookingStatusVariables {
  id: string
  kodeBooking: string
  nextStatus: UpdateBookingStatusRequest['status']
}

interface AdminBookingsQueryFilterKey {
  date?: string | null
  status?: AdminBookingStatusFilter
}

export function applyOptimisticStatusUpdate(
  current: AdminBookingsResponse,
  bookingId: string,
  nextStatus: BookingStatus,
  activeStatusFilter: AdminBookingStatusFilter = 'all',
): AdminBookingsResponse {
  const target = current.bookings.find((item) => item.id === bookingId)
  if (!target || target.status === nextStatus) {
    return current
  }

  const prevStatus = target.status
  const nextSummary: DailySummary = {
    ...current.summary,
    [prevStatus]: Math.max(0, current.summary[prevStatus] - 1),
    [nextStatus]: current.summary[nextStatus] + 1,
  }

  const updatedBooking: AdminBooking = {
    ...target,
    status: nextStatus,
  }

  const nextBookings =
    activeStatusFilter === 'all' || activeStatusFilter === nextStatus
      ? current.bookings.map((item) => (item.id === bookingId ? updatedBooking : item))
      : current.bookings.filter((item) => item.id !== bookingId)

  return {
    ...current,
    summary: nextSummary,
    bookings: nextBookings,
  }
}

export function useAdminBookingsQuery(
  date: string,
  status: AdminBookingStatusFilter = 'all',
  enabled = true,
) {
  return useQuery<AdminBookingsResponse>({
    queryKey: queryKeys.adminBookings(date, status),
    queryFn: () => getAdminBookings({ date, status }),
    enabled,
    refetchInterval: ADMIN_BOOKINGS_POLL_INTERVAL_MS,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
  })
}

export function useUpdateBookingStatusMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, nextStatus }: UpdateBookingStatusVariables) =>
      updateBookingStatus(id, { status: nextStatus }),
    onMutate: async ({ id, nextStatus }) => {
      await queryClient.cancelQueries({ queryKey: ['admin', 'bookings'] })

      const previousQueries = queryClient.getQueriesData<AdminBookingsResponse>({
        queryKey: ['admin', 'bookings'],
      })

      for (const [key, data] of previousQueries) {
        if (!data) {
          continue
        }
        const filterObj = Array.isArray(key)
          ? (key[2] as AdminBookingsQueryFilterKey | undefined)
          : undefined
        const activeFilter = filterObj?.status ?? 'all'
        const updated = applyOptimisticStatusUpdate(data, id, nextStatus, activeFilter)
        if (updated !== data) {
          queryClient.setQueryData<AdminBookingsResponse>(key, updated)
        }
      }

      return { previousQueries }
    },
    onError: (_error, _variables, context) => {
      if (!context?.previousQueries) {
        return
      }
      for (const [key, data] of context.previousQueries as Array<
        [QueryKey, AdminBookingsResponse | undefined]
      >) {
        queryClient.setQueryData(key, data)
      }
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['slots'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.ticket(variables.kodeBooking) })
    },
  })
}

export function useCreateWalkInMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateWalkInRequest) => createWalkInBooking(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['slots'] })
    },
  })
}
