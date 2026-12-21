import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

jest.setTimeout(20000);

const ANNUAL_OPEN = {
  year: 2026, closed: false,
  me: { position: 3, books: 7 },
  leader: { username: 'ana', displayName: 'Ana García', books: 12 },
};

const reader = (position: number, name: string, books: number, isMe = false) => ({
  position, id: `u${position}`, username: name.toLowerCase(), displayName: name, avatarUrl: null, books, isMe,
});

const RANKING = {
  year: 2026, closed: false, closesAt: '2026-12-31T11:00:00.000Z', winner: null,
  items: [reader(1, 'Ana García', 12), reader(2, 'Luis Pérez', 9), reader(3, 'Yo', 7, true), reader(4, 'Marta Ruiz', 1)],
};

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

type Sent = { url: string; method: string };

function mockApi({
  annual = ANNUAL_OPEN as unknown, annualWin = null as unknown, celebrateStatus = 200,
}: { annual?: unknown; annualWin?: unknown; celebrateStatus?: number } = {}) {
  const sent: Sent[] = [];
  global.fetch = jest.fn((url: string, init?: { method?: string }) => {
    const method = init?.method ?? 'GET';
    sent.push({ url, method });
    if (url.includes('/celebrated')) return json(celebrateStatus, { celebrated: true });
    if (url.includes('/api/annual-ranking')) return json(200, RANKING);
    if (url.includes('/api/challenge-board')) return json(200, { items: [], annual, annualWin });
    if (url.endsWith('/api/users/me')) return json(200, { id: 'u3', username: 'yo', displayName: 'Yo', stats: {} });
    return json(404, {});
  }) as unknown as typeof fetch;
  return sent;
}

describe('Reto anual', () => {
  it('shows its card with the dates, the reader place and the leader', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/retos' });
    expect(await screen.findByText('El gran reto lector 2026')).toBeTruthy();
    expect(screen.getByText('Reto anual')).toBeTruthy();
    expect(screen.getByText('¿Cuántos libros conseguirás leer este año?')).toBeTruthy();
    expect(screen.getByText('Del 1 de enero al 31 de diciembre de 2026.')).toBeTruthy();
    expect(screen.getByText('El recuento se cerrará el 31 de diciembre a las 12:00 del mediodía.')).toBeTruthy();
    expect(screen.getByText('Tu posición actual')).toBeTruthy();
    expect(screen.getByText('3.º puesto')).toBeTruthy();
    expect(screen.getByText('Has registrado 7 libros.')).toBeTruthy();
    expect(screen.getByText('En cabeza: Ana García, con 12 libros.')).toBeTruthy();
  });

  it('tells a reader with no books yet', async () => {
    mockApi({ annual: { ...ANNUAL_OPEN, me: null, leader: null } });
    await renderRouter('./app', { initialUrl: '/retos' });
    expect(await screen.findByText('Aún no has terminado ningún libro este año.')).toBeTruthy();
    expect(screen.queryByText('Tu posición actual')).toBeNull();
    expect(screen.getByText('Nadie ha terminado aún ningún libro.')).toBeTruthy();
  });

  it('shows the winner once closed', async () => {
    mockApi({ annual: { ...ANNUAL_OPEN, closed: true } });
    await renderRouter('./app', { initialUrl: '/retos' });
    expect(await screen.findByText('Reto cerrado · Ganador: Ana García (12 libros)')).toBeTruthy();
    expect(screen.getByText('El recuento se cerró el 31 de diciembre a las 12:00 del mediodía.')).toBeTruthy();
    expect(screen.getByText('Tu posición final')).toBeTruthy();
  });

  it('shows a closed year with no winner', async () => {
    mockApi({ annual: { ...ANNUAL_OPEN, closed: true, me: null, leader: null } });
    await renderRouter('./app', { initialUrl: '/retos' });
    expect(await screen.findByText('Reto cerrado · Sin ganador este año')).toBeTruthy();
  });

  it('opens the standings of the year', async () => {
    const sent = mockApi();
    await renderRouter('./app', { initialUrl: '/retos' });
    await fireEvent.press(await screen.findByText('El gran reto lector 2026'));
    expect(await screen.findByText('Luis Pérez')).toBeTruthy();
    expect(screen.getByText('12 libros')).toBeTruthy();
    expect(screen.getByText('1 libro')).toBeTruthy();
    expect(sent.some((s) => s.url.endsWith('/api/annual-ranking'))).toBe(true);
  });
});

describe('Ganador del reto anual', () => {
  const WIN = { year: 2026, books: 12 };
  const MESSAGE = 'Has ganado El gran reto lector 2026 con 12 libros.';

  it('celebrates the win and records it once closed', async () => {
    const sent = mockApi({ annualWin: WIN });
    await renderRouter('./app', { initialUrl: '/retos' });
    expect(await screen.findByText(MESSAGE)).toBeTruthy();
    expect(screen.getByText('¡Enhorabuena!')).toBeTruthy();
    await fireEvent.press(screen.getByText('¡Genial!'));
    await waitFor(() => expect(screen.queryByText(MESSAGE)).toBeNull());
    expect(sent.some((s) => s.method === 'POST' && s.url.includes('/api/annual-ranking/2026/celebrated'))).toBe(true);
  });

  it('does not celebrate without a win', async () => {
    mockApi();
    await renderRouter('./app', { initialUrl: '/retos' });
    await screen.findByText('El gran reto lector 2026');
    expect(screen.queryByText('¡Enhorabuena!')).toBeNull();
  });

  it('closes the message even if recording it fails', async () => {
    mockApi({ annualWin: WIN, celebrateStatus: 500 });
    await renderRouter('./app', { initialUrl: '/retos' });
    await fireEvent.press(await screen.findByText('¡Genial!'));
    await waitFor(() => expect(screen.queryByText(MESSAGE)).toBeNull());
  });
});
