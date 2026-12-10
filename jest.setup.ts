import React from 'react';

// The same signOut on every useAuth() call, so tests can check it was called.
const mockSignOut = jest.fn(() => Promise.resolve());
beforeEach(() => mockSignOut.mockClear());

jest.mock('@clerk/expo', () => ({
  ClerkProvider: ({ children }: { children: React.ReactNode }) => children,
  ClerkLoaded: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    isLoaded: true,
    isSignedIn: true,
    getToken: () => Promise.resolve('test-token'),
    userId: 'test-user-id',
    signOut: mockSignOut,
  }),
  useSignIn: () => ({
    signIn: {
      password: jest.fn(),
      finalize: jest.fn(),
      status: 'complete',
    },
    errors: { fields: {}, global: null },
  }),
  useSignUp: () => ({
    signUp: {
      password: jest.fn(),
      finalize: jest.fn(),
      verifications: {
        sendEmailCode: jest.fn(),
        verifyEmailCode: jest.fn(),
      },
    },
  }),
  useSSO: () => ({
    startSSOFlow: jest.fn(),
  }),
  useUser: () => ({
    isLoaded: true,
    isSignedIn: true,
    user: { id: 'test-user-id', username: 'testuser' },
  }),
}));
