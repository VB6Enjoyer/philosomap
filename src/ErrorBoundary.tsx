import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  /** Shown in place of `children` once one of them fails to draw. */
  fallback: ReactNode;
  children: ReactNode;
}

/**
 * Keeps an error in one part of the page from blanking all of it, as React
 * otherwise does. React itself writes the error to the console.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override render() {
    return this.state.hasFailed ? this.props.fallback : this.props.children;
  }
}
