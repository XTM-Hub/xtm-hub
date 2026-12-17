import { vi, type Mock } from 'vitest';

type MutationOutcome = 'success' | 'error';

interface MutationCallbacks {
  onSuccess?: (data: unknown, variables: unknown) => unknown;
  onError?: (error: unknown, variables: unknown) => unknown;
  onSettled?: (data: unknown, error: unknown, variables: unknown) => unknown;
}

/**
 * Makes a generated `use<Name>Mutation` hook mock settle like react-query: the
 * hook-level callbacks run once `mutate` has been called and the request
 * resolves, `onSettled` after `onSuccess` or `onError`.
 *
 * `outcome` may depend on the variables, to make one call fail and another
 * succeed.
 *
 * `isPending` is what the hook reports while the request is in flight, `data`
 * what a successful request answers.
 *
 * `mutateAsync` runs the same callbacks, then answers `data` or rejects
 * with `error`.
 *
 * Returns the `mutate` spy, called with the variables the component sends
 * through `mutate` or `mutateAsync`.
 */
export const mockMutationHook = <TVariables = unknown>(
  hookMock: Mock,
  outcome: MutationOutcome | ((variables: TVariables) => MutationOutcome),
  {
    error = new Error('SERVER_ERROR'),
    isPending = false,
    data = {},
  }: { error?: Error; isPending?: boolean; data?: unknown } = {}
) => {
  const mutate = vi.fn();
  const outcomeOf = (variables: TVariables) =>
    typeof outcome === 'function' ? outcome(variables) : outcome;
  const settle = (callbacks: MutationCallbacks, variables: TVariables) => {
    if (outcomeOf(variables) === 'success') {
      callbacks.onSuccess?.(data, variables);
      callbacks.onSettled?.(data, null, variables);
    } else {
      callbacks.onError?.(error, variables);
      callbacks.onSettled?.(undefined, error, variables);
    }
  };
  hookMock.mockImplementation(
    (_client: unknown, callbacks: MutationCallbacks = {}) => ({
      mutate: (variables: TVariables) => {
        mutate(variables);
        void Promise.resolve().then(() => settle(callbacks, variables));
      },
      mutateAsync: async (variables: TVariables) => {
        mutate(variables);
        await Promise.resolve();
        settle(callbacks, variables);
        if (outcomeOf(variables) === 'error') {
          throw error;
        }
        return data;
      },
      isPending,
    })
  );

  return mutate;
};
