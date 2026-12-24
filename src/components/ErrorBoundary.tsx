import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Uncaught UI error:', error, info.componentStack)
  }

  private handleReset = (): void => {
    this.setState({ hasError: false })
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-xl font-bold tracking-tight">Terjadi Kesalahan</h1>
          <p className="text-muted-foreground text-sm">
            Halaman mengalami gangguan tak terduga. Silakan muat ulang atau coba lagi.
          </p>
          <div className="flex gap-2">
            <Button type="button" onClick={this.handleReset}>
              Coba Lagi
            </Button>
            <Button type="button" variant="outline" onClick={() => window.location.assign('/')}>
              Ke Beranda
            </Button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
