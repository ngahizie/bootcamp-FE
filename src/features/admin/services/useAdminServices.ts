import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createAdminService,
  getAdminServices,
  queryKeys,
  toggleAdminService,
  updateAdminService,
} from '@/api'
import type { CreateServiceRequest, UpdateServiceRequest } from '@/api/types'

function invalidateServiceRelatedQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.adminServices })
  void queryClient.invalidateQueries({ queryKey: ['public', 'businesses'] })
  void queryClient.invalidateQueries({ queryKey: ['business'] })
  void queryClient.invalidateQueries({ queryKey: ['slots'] })
}

export function useAdminServicesQuery() {
  return useQuery({
    queryKey: queryKeys.adminServices,
    queryFn: getAdminServices,
  })
}

export function useCreateServiceMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateServiceRequest) => createAdminService(payload),
    onSuccess: () => {
      invalidateServiceRelatedQueries(queryClient)
    },
  })
}

export function useUpdateServiceMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateServiceRequest }) =>
      updateAdminService(id, payload),
    onSuccess: () => {
      invalidateServiceRelatedQueries(queryClient)
    },
  })
}

export function useToggleServiceMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => toggleAdminService(id),
    onSuccess: () => {
      invalidateServiceRelatedQueries(queryClient)
    },
  })
}
