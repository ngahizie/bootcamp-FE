import { addDaysToYmd, getTodayWIB } from '@/lib/time'
import { useBusinessQuery } from '@/features/public/useBusinessQuery'
import { useSlotsQuery } from '@/features/public/useSlotsQuery'

const PREVIEW_STALE_TIME_MS = 60_000

export function useVenuePreview(slug: string, date: string, options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true
  const businessQuery = useBusinessQuery(slug, {
    enabled,
    staleTime: PREVIEW_STALE_TIME_MS,
  })
  const firstService = businessQuery.data?.services[0]
  const slotsQuery = useSlotsQuery(slug, firstService?.id ?? '', date, {
    enabled: enabled && Boolean(firstService),
    staleTime: PREVIEW_STALE_TIME_MS,
  })
  const slots = slotsQuery.data?.slots ?? []
  const todayYmd = getTodayWIB()
  const shouldLookAhead =
    enabled &&
    date === todayYmd &&
    Boolean(firstService) &&
    slotsQuery.isSuccess &&
    slots.length === 0
  const nextDate = addDaysToYmd(date, 1)
  const nextSlotsQuery = useSlotsQuery(
    slug,
    shouldLookAhead ? (firstService?.id ?? '') : '',
    shouldLookAhead ? nextDate : '',
    {
      enabled: shouldLookAhead,
      staleTime: PREVIEW_STALE_TIME_MS,
    },
  )
  const nextSlots = nextSlotsQuery.data?.slots ?? []
  const usingNextDay = shouldLookAhead && nextSlots.length > 0

  return {
    business: businessQuery.data?.business,
    service: firstService,
    slots: usingNextDay ? nextSlots : slots,
    isLoading:
      enabled &&
      (businessQuery.isPending ||
        (Boolean(firstService) && slotsQuery.isPending) ||
        (shouldLookAhead && nextSlotsQuery.isPending)),
    isHoliday: Boolean(slotsQuery.data?.is_holiday),
    usingNextDay,
  }
}
