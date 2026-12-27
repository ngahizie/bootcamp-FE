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

export function getAdminServices(): Promise<AdminService[]> {
  return apiRequest<AdminService[]>('/admin/services')
}

export function createAdminService(payload: CreateServiceRequest): Promise<AdminService> {
  return apiRequest<AdminService>('/admin/services', {
    method: 'POST',
    body: payload,
  })
}

export function updateAdminService(
  id: string,
  payload: UpdateServiceRequest,
): Promise<AdminService> {
  return apiRequest<AdminService>(`/admin/services/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  })
}

export function toggleAdminService(id: string): Promise<AdminService> {
  return apiRequest<AdminService>(`/admin/services/${encodeURIComponent(id)}/toggle`, {
    method: 'PATCH',
  })
}

export function getAdminBusiness(): Promise<Business> {
  return apiRequest<Business>('/admin/business')
}

export function updateAdminBusiness(payload: UpdateBusinessRequest): Promise<Business> {
  return apiRequest<Business>('/admin/business', {
    method: 'PUT',
    body: payload,
  })
}

export function updateAdminStoreStatus(
  payload: UpdateStoreStatusRequest,
): Promise<UpdateStoreStatusResponse> {
  return apiRequest<UpdateStoreStatusResponse>('/admin/business/status', {
    method: 'PATCH',
    body: payload,
  })
}
