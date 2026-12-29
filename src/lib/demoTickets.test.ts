import { describe, expect, it } from 'vitest'
import {
  DEMO_SAMPLE_TICKETS,
  PRIMARY_DEMO_TICKET_CODE,
  PRIMARY_DEMO_TICKET_PATH,
} from './demoTickets'

describe('demoTickets', () => {
  it('memakai kode seed backend yang stabil, bukan kode mock lama', () => {
    expect(PRIMARY_DEMO_TICKET_CODE).toBe('INV-DEM237')
    expect(PRIMARY_DEMO_TICKET_PATH).toBe('/ticket/INV-DEM237')
    const codes: string[] = DEMO_SAMPLE_TICKETS.map((item) => item.kode)
    expect(codes).toEqual(['INV-DEM237', 'INV-DEM236'])
    expect(codes).not.toContain('INV-P6Q7R8')
    expect(codes).not.toContain('INV-X9Y8Z7')
  })
})
