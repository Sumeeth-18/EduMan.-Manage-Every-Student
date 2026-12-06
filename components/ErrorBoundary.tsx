'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { BTN_PRIMARY } from '@/lib/ui';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let parsedMessage = error.message || 'An unexpected error occurred.';
    try {
      const json = JSON.parse(error.message);
      if (json && typeof json.error === 'string') {
        parsedMessage = `${json.error} (${json.operationType || 'read'} on ${json.path || 'workspace'})`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: parsedMessage };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('EduMan ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] p-6 dark:bg-[#111111]">
          <div className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#F5F8FB] p-6 dark:border-[#333333] dark:bg-[#1A1A1A]">
            <div className="flex items-center gap-3 text-red-700 dark:text-red-400">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-bold">Workspace Access Issue</h2>
            </div>
            <p className="mt-3 text-sm text-[#0E324D] dark:text-[#B3CCE0]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className={`mt-5 ${BTN_PRIMARY}`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
