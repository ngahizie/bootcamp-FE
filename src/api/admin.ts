import { apiRequest } from './client'
import type {
  AdminBooking,
  AdminBookingStatusFilter,
  AdminBookingsResponse,
  AdminService,
  Business,
  CreateServiceRequest,
  CreateWalkInRequest,
  UpdateBookingStatusRequest,
  UpdateBusinessRequest,
  UpdateServiceRequest,
  UpdateStoreStatusRequest,
  UpdateStoreStatusResponse,
} from './types'

export interface GetAdminBookingsParams {
  date?: string
  status?: AdminBookingStatusFilter
}

export function getAdminBookings(
  params: GetAdminBookingsParams = {},
): Promise<AdminBookingsResponse> {
  return apiRequest<AdminBookingsResponse>('/admin/bookings', {
    params: {
      date: params.date,
      status: params.status,
    },
  })
}

export function createWalkInBooking(payload: CreateWalkInRequest): Promise<AdminBooking> {
  return apiRequest<AdminBooking>('/admin/bookings/walk-in', {
    method: 'POST',
    body: payload,
  })
}

export function updateBookingStatus(
  id: string,
  payload: UpdateBookingStatusRequest,
): Promise<AdminBooking> {
  return apiRequest<AdminBooking>(`/admin/bookings/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: payload,
  })
}

function unwrapAdminPayload<T>(payload: unknown, key: string): T {
  if (payload && typeof payload === 'object' && key in payload) {
    const wrapped = (payload as Record<string, T | undefined>)[key]
    if (wrapped !== undefined) {
      return wrapped
    }
  }
  return payload as T
}

export async function getAdminServices(): Promise<AdminService[]> {
  const payload = await apiRequest<AdminService[] | { services?: AdminService[] | null }>(
    '/admin/services',
  )
  const list = unwrapAdminPayload<AdminService[] | null>(payload, 'services')
  return Array.isArray(list) ? list : []
}

export async function createAdminService(payload: CreateServiceRequest): Promise<AdminService> {
  const data = await apiRequest<AdminService | { service?: AdminService }>('/admin/services', {
    method: 'POST',
    body: payload,
  })
  return unwrapAdminPayload<AdminService>(data, 'service')
}

export async function updateAdminService(
  id: string,
  payload: UpdateServiceRequest,
): Promise<AdminService> {
  const data = await apiRequest<AdminService | { service?: AdminService }>(
    `/admin/services/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: payload,
    },
  )
  return unwrapAdminPayload<AdminService>(data, 'service')
}

export async function toggleAdminService(id: string): Promise<AdminService> {
  const data = await apiRequest<AdminService | { service?: AdminService }>(
    `/admin/services/${encodeURIComponent(id)}/toggle`,
    {
      method: 'PATCH',
    },
  )
  return unwrapAdminPayload<AdminService>(data, 'service')
}

export async function getAdminBusiness(): Promise<Business> {
  const payload = await apiRequest<Business | { business?: Business }>('/admin/business')
  return unwrapAdminPayload<Business>(payload, 'business')
}

export async function updateAdminBusiness(payload: UpdateBusinessRequest): Promise<Business> {
  const data = await apiRequest<Business | { business?: Business }>('/admin/business', {
    method: 'PUT',
    body: payload,
  })
  return unwrapAdminPayload<Business>(data, 'business')
}

export function updateAdminStoreStatus(
  payload: UpdateStoreStatusRequest,
): Promise<UpdateStoreStatusResponse> {
  return apiRequest<UpdateStoreStatusResponse>('/admin/business/status', {
    method: 'PATCH',
    body: payload,
  })
}
