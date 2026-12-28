import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getAdminBusiness,
  queryKeys,
  updateAdminBusiness,
  type Business,
  type UpdateBusinessRequest,
} from '@/api'

export function useAdminBusinessQuery() {
  return useQuery<Business>({
    queryKey: queryKeys.adminBusiness,
    queryFn: getAdminBusiness,
  })
}

export function useUpdateAdminBusinessMutation() {
  const queryClient = useQueryClient()

  return useMutation<Business, Error, UpdateBusinessRequest>({
    mutationFn: updateAdminBusiness,
    onSuccess: (updatedBusiness) => {
      queryClient.setQueryData(queryKeys.adminBusiness, updatedBusiness)
      void queryClient.invalidateQueries({ queryKey: queryKeys.business(updatedBusiness.slug) })
      void queryClient.invalidateQueries({ queryKey: ['slots', updatedBusiness.slug] })
      void queryClient.invalidateQueries({ queryKey: ['public', 'businesses'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.authMe })
    },
  })
}
