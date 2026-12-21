import React from 'react';

// Signed in by default; signOut() (the same mock on every useAuth() call, so tests
// can check it was called) signs out, and __setSignedIn lets a test start signed out.
const mockAuthState = { isSignedIn: true };
const mockSignOut = jest.fn(() => {
  mockAuthState.isSignedIn = false;
  return Promise.resolve();
});
beforeEach(() => {
  mockSignOut.mockClear();
  mockAuthState.isSignedIn = true;
});

const mockHandleRedirectCallback = jest.fn(() => Promise.resolve());
beforeEach(() => mockHandleRedirectCallback.mockClear());

jest.mock('@clerk/expo', () => ({
  __setSignedIn: (signedIn: boolean) => {
    mockAuthState.isSignedIn = signedIn;
  },
  useClerk: () => ({
    handleRedirectCallback: mockHandleRedirectCallback,
    client: { signIn: { status: null }, signUp: { status: null, missingFields: [] } },
  }),
  ClerkProvider: ({ children }: { children: React.ReactNode }) => children,
  ClerkLoaded: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    isLoaded: true,
    isSignedIn: mockAuthState.isSignedIn,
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
    errors: { fields: {}, global: null },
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

// Files live in memory; `__files` lets a test look at them or put one there. Emptied before each test.
const mockFiles = new Map<string, string>();
beforeEach(() => mockFiles.clear());

jest.mock('expo-file-system', () => ({
  __files: mockFiles,
  Paths: { document: 'file:///documents' },
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    async text() {
      return mockFiles.get(this.uri) ?? '';
    }
    async write(content: string) {
      mockFiles.set(this.uri, content);
    }
    async move(destination: { uri: string }) {
      mockFiles.set(destination.uri, mockFiles.get(this.uri) ?? '');
      mockFiles.delete(this.uri);
    }
  },
}));
