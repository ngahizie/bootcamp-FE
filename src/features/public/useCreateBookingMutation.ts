import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createBooking, queryKeys } from '@/api'
import type { CreateBookingRequest } from '@/api/types'

export function useCreateBookingMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateBookingRequest) => createBooking(payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.slots(variables.business_slug, variables.service_id, variables.tanggal),
      })
      void queryClient.invalidateQueries({
        queryKey: queryKeys.business(variables.business_slug),
      })
      void queryClient.invalidateQueries({
        queryKey: queryKeys.customerBookings,
      })
    },
  })
}
