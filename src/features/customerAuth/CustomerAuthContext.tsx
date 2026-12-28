import { QueryClientContext } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  getCustomerMe,
  isApiError,
  loginCustomer,
  loginCustomerWithGoogle,
  logoutCustomer,
  queryKeys,
  registerCustomer,
  setCustomerUnauthorizedHandler,
  updateCustomerProfile,
  type CustomerLoginRequest,
  type CustomerProfile,
  type CustomerRegisterRequest,
  type CustomerUpdateProfileRequest,
} from '@/api'

const CUSTOMER_SESSION_KEY = 'siram_customer_session_v1'

export function readCustomerSession(): CustomerProfile | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CUSTOMER_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CustomerProfile>
    if (
      typeof parsed.nama === 'string' &&
      parsed.nama.trim() &&
      typeof parsed.email === 'string' &&
      parsed.email.trim() &&
      (typeof parsed.telepon === 'string' ||
        parsed.telepon === null ||
        parsed.telepon === undefined)
    ) {
      return {
        id: typeof parsed.id === 'string' && parsed.id ? parsed.id : 'cust-local',
        nama: parsed.nama.trim(),
        email: parsed.email.trim(),
        telepon: typeof parsed.telepon === 'string' ? parsed.telepon.trim() : '',
        kota: typeof parsed.kota === 'string' ? parsed.kota.trim() : undefined,
        provider: parsed.provider === 'google' ? 'google' : 'local',
        is_new_user: Boolean(parsed.is_new_user),
        needs_profile_completion: Boolean(parsed.needs_profile_completion),
      }
    }
    return null
  } catch {
    return null
  }
}

export function saveCustomerSession(profile: CustomerProfile | null): void {
  if (typeof window === 'undefined') return
  try {
    if (profile) {
      window.localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(profile))
    } else {
      window.localStorage.removeItem(CUSTOMER_SESSION_KEY)
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

export interface CustomerAuthContextValue {
  customer: CustomerProfile | null
  isLoading: boolean
  login: (payload: CustomerLoginRequest) => Promise<CustomerProfile>
  register: (payload: CustomerRegisterRequest) => Promise<CustomerProfile>
  loginWithGoogle: (code: string) => Promise<CustomerProfile>
  updateProfile: (payload: CustomerUpdateProfileRequest) => Promise<CustomerProfile>
  logout: () => Promise<void>
}

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null)

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useContext(QueryClientContext)
  const [customer, setCustomer] = useState<CustomerProfile | null>(() => readCustomerSession())
  const [isLoading, setIsLoading] = useState(false)
  const sessionVersionRef = useRef(0)

  useEffect(() => {
    setCustomerUnauthorizedHandler(() => {
      sessionVersionRef.current += 1
      setCustomer(null)
      saveCustomerSession(null)
      queryClient?.removeQueries({ queryKey: queryKeys.customerBookings })
    })
    return () => {
      setCustomerUnauthorizedHandler(null)
    }
  }, [queryClient])

  useEffect(() => {
    if (import.meta.env.MODE === 'test') {
      return
    }
    let active = true
    const mountVersion = sessionVersionRef.current
    void getCustomerMe()
      .then((res) => {
        if (!active || sessionVersionRef.current !== mountVersion) return
        setCustomer(res.customer)
        saveCustomerSession(res.customer)
      })
      .catch((error: unknown) => {
        if (!active || sessionVersionRef.current !== mountVersion) return
        if (isApiError(error) && error.status === 401) {
          setCustomer(null)
          saveCustomerSession(null)
        }
      })
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (payload: CustomerLoginRequest) => {
    setIsLoading(true)
    try {
      const res = await loginCustomer(payload)
      sessionVersionRef.current += 1
      setCustomer(res.customer)
      saveCustomerSession(res.customer)
      return res.customer
    } finally {
      setIsLoading(false)
    }
  }, [])

  const register = useCallback(async (payload: CustomerRegisterRequest) => {
    setIsLoading(true)
    try {
      const res = await registerCustomer(payload)
      sessionVersionRef.current += 1
      setCustomer(res.customer)
      saveCustomerSession(res.customer)
      return res.customer
    } finally {
      setIsLoading(false)
    }
  }, [])

  const loginWithGoogle = useCallback(async (code: string) => {
    setIsLoading(true)
    try {
      const redirectUri =
        typeof window !== 'undefined' ? `${window.location.origin}/auth/google/callback` : undefined
      const res = await loginCustomerWithGoogle({ code, redirect_uri: redirectUri })
      sessionVersionRef.current += 1
      setCustomer(res.customer)
      saveCustomerSession(res.customer)
      return res.customer
    } finally {
      setIsLoading(false)
    }
  }, [])

  const updateProfile = useCallback(async (payload: CustomerUpdateProfileRequest) => {
    setIsLoading(true)
    try {
      const res = await updateCustomerProfile(payload)
      const completed: CustomerProfile = {
        ...res.customer,
        is_new_user: false,
        needs_profile_completion: false,
      }
      sessionVersionRef.current += 1
      setCustomer(completed)
      saveCustomerSession(completed)
      return completed
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    setIsLoading(true)
    try {
      await logoutCustomer().catch(() => undefined)
      sessionVersionRef.current += 1
      setCustomer(null)
      saveCustomerSession(null)
      queryClient?.removeQueries({ queryKey: queryKeys.customerBookings })
    } finally {
      setIsLoading(false)
    }
  }, [queryClient])

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        isLoading,
        login,
        register,
        loginWithGoogle,
        updateProfile,
        logout,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  )
}

export function useCustomerAuth(): CustomerAuthContextValue {
  const ctx = useContext(CustomerAuthContext)
  if (!ctx) {
    throw new Error('useCustomerAuth harus digunakan di dalam CustomerAuthProvider')
  }
  return ctx
}

export function useOptionalCustomerAuth(): CustomerAuthContextValue | null {
  return useContext(CustomerAuthContext)
}
