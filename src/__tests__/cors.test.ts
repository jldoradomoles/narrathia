import type { VercelRequest, VercelResponse } from '@vercel/node';
import { applyCors } from '../../api/_cors';

function fakeRes() {
  const headers: Record<string, string> = {};
  const res = {
    headers,
    statusCode: 0,
    ended: false,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    end() {
      res.ended = true;
      return res;
    },
  };
  return res;
}

const req = (method: string, origin?: string) =>
  ({ method, headers: origin ? { origin } : {} }) as unknown as VercelRequest;

describe('applyCors', () => {
  it('allows the Expo web dev server', () => {
    const res = fakeRes();
    const handled = applyCors(req('GET', 'http://localhost:8081'), res as unknown as VercelResponse);
    expect(handled).toBe(false);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:8081');
    expect(res.headers['access-control-allow-headers']).toContain('Authorization');
  });

  it('answers the preflight request itself', () => {
    const res = fakeRes();
    const handled = applyCors(req('OPTIONS', 'http://127.0.0.1:19006'), res as unknown as VercelResponse);
    expect(handled).toBe(true);
    expect(res.statusCode).toBe(204);
    expect(res.ended).toBe(true);
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
  });

  it.each(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])('lets the browser send %s, which the API uses', (method) => {
    const res = fakeRes();
    applyCors(req('OPTIONS', 'http://localhost:8081'), res as unknown as VercelResponse);
    const allowed = res.headers['access-control-allow-methods'].split(',').map((m) => m.trim());
    expect(allowed).toContain(method);
  });

  it('gives no CORS headers to other websites', () => {
    const res = fakeRes();
    applyCors(req('GET', 'https://evil.example.com'), res as unknown as VercelResponse);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('leaves requests from the mobile app (no Origin) untouched', () => {
    const res = fakeRes();
    const handled = applyCors(req('GET'), res as unknown as VercelResponse);
    expect(handled).toBe(false);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
