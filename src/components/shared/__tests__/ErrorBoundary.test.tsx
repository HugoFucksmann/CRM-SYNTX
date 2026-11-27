import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../ErrorBoundary';

function BoomComponent(): React.ReactElement {
  throw new Error('SECRET_DB_STACK_DETAIL');
}

describe('ErrorBoundary (SEC-05)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('hides technical error message and stack trace when DEV is false', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('DEV', false);

    render(
      <ErrorBoundary>
        <BoomComponent />
      </ErrorBoundary>
    );

    expect(screen.queryByText(/SECRET_DB_STACK_DETAIL/)).toBeNull();
    expect(screen.getByText(/Ocurrió un inconveniente inesperado/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Recargar aplicación/i })).toBeTruthy();
  });

  it('displays error message in DEV mode for debugging', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('DEV', true);

    render(
      <ErrorBoundary>
        <BoomComponent />
      </ErrorBoundary>
    );

    expect(screen.getByText(/SECRET_DB_STACK_DETAIL/)).toBeTruthy();
  });
});
