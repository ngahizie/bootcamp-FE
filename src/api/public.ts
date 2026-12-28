import { apiRequest } from './client'
import type {
  CreateBookingRequest,
  CreateBookingResponse,
  CustomerBookingItem,
  PublicBusinessResponse,
  PublicDirectoryParams,
  PublicDirectoryResponse,
  SlotsResponse,
  Ticket,
} from './types'

export function getPublicBusinesses(
  params: PublicDirectoryParams = {},
): Promise<PublicDirectoryResponse> {
  return apiRequest<PublicDirectoryResponse>('/public/businesses', {
    params: {
      q: params.q,
      category: params.category,
      sort: params.sort,
      lat: params.lat,
      lng: params.lng,
    },
  })
}

export function getBusinessBySlug(slug: string): Promise<PublicBusinessResponse> {
  return apiRequest<PublicBusinessResponse>(`/businesses/${encodeURIComponent(slug)}`)
}

export function getAvailableSlots(
  slug: string,
  serviceId: string,
  date: string,
): Promise<SlotsResponse> {
  return apiRequest<SlotsResponse>(`/businesses/${encodeURIComponent(slug)}/slots`, {
    params: {
      service_id: serviceId,
      date,
    },
  })
}

export function createBooking(payload: CreateBookingRequest): Promise<CreateBookingResponse> {
  return apiRequest<CreateBookingResponse>('/bookings', {
    method: 'POST',
    body: payload,
  })
}

export function getTicketByCode(kodeBooking: string): Promise<Ticket> {
  return apiRequest<Ticket>(`/bookings/${encodeURIComponent(kodeBooking)}`)
}

export async function getCustomerBookings(): Promise<CustomerBookingItem[]> {
  const payload = await apiRequest<
    CustomerBookingItem[] | { bookings?: CustomerBookingItem[] | null }
  >('/public/customers/bookings')

  const rawList = Array.isArray(payload)
    ? payload
    : payload && Array.isArray(payload.bookings)
      ? payload.bookings
      : []

  return rawList.filter((item): item is CustomerBookingItem =>
    Boolean(item && typeof item === 'object'),
  )
}
