import { act, renderHook } from '@testing-library/react-native';
import { useFreshAttempt } from '@/lib/useFreshAttempt';

type Attempt = { id: string | null; reset: jest.Mock };

const attempt = (id: string | null): Attempt => ({ id, reset: jest.fn(() => Promise.resolve({ error: null })) });

describe('useFreshAttempt', () => {
  it('runs the action straight away when no attempt is in progress', async () => {
    const fresh = attempt(null);
    const { result } = await renderHook(() => useFreshAttempt(fresh));
    const action = jest.fn();

    await act(() => result.current(action));

    expect(fresh.reset).not.toHaveBeenCalled();
    expect(action).toHaveBeenCalledWith(fresh);
  });

  // Clerk's signIn.sso() does nothing when a sign-in from an earlier password
  // attempt is still open, so that one has to be cleared first. reset() swaps
  // the resource, and the new one only arrives on the next render.
  it('resets a leftover attempt and runs the action on the fresh one', async () => {
    const leftover = attempt('sia_old');
    const { result, rerender } = await renderHook(({ a }: { a: Attempt }) => useFreshAttempt(a), {
      initialProps: { a: leftover },
    });
    const action = jest.fn();

    await act(() => result.current(action));

    expect(leftover.reset).toHaveBeenCalledTimes(1);
    expect(action).not.toHaveBeenCalled();

    const fresh = attempt(null);
    await rerender({ a: fresh });

    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith(fresh);

    await rerender({ a: attempt(null) });
    expect(action).toHaveBeenCalledTimes(1);
  });
});
