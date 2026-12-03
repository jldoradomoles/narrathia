import React from 'react';

jest.mock('@clerk/expo', () => ({
  ClerkProvider: ({ children }: { children: React.ReactNode }) => children,
  ClerkLoaded: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    isLoaded: true,
    isSignedIn: true,
    getToken: () => Promise.resolve('test-token'),
    userId: 'test-user-id',
    signOut: jest.fn(),
  }),
  useSignIn: () => ({
    signIn: {
      password: jest.fn(),
      finalize: jest.fn(),
      status: 'complete',
    },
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
