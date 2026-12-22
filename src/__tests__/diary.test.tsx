import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { toIsoDay } from '@/lib/dates';
import { currentMonthKey, formatDiaryMonth, shiftMonth } from '@/lib/diaryMonth';

jest.setTimeout(20000);

const THIS_MONTH = currentMonthKey();
const LAST_MONTH = shiftMonth(THIS_MONTH, -1);

const REVIEW = {
  id: 'r1',
  rating: 5,
  body: 'Laberintos mentales extraordinarios',
  date: `${THIS_MONTH}-03`,
  book: { id: 'b1', title: 'Ficciones', author: 'Jorge Luis Borges', coverUrl: null },
};

function summary(month: string, extra: Record<string, unknown> = {}) {
  return {
    month,
    books: { month: 2, total: 14 },
    pages: { month: 512, total: 4120 },
    days: { month: 9, total: 133 },
    reviews: [REVIEW],
    ...extra,
  };
}

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

/** Answers the diary summary with `answer(month)`; records every URL asked for. */
function mockApi(answer: (month: string) => Promise<unknown> = (m) => json(200, summary(m))) {
  const urls: string[] = [];
  global.fetch = jest.fn((url: string) => {
    urls.push(url);
    const month = url.match(/\/api\/diary\/summary\?month=(\d{4}-\d{2})/)?.[1];
    if (month) return answer(month);
    if (url.endsWith('/api/users/me')) return json(200, { id: 'u1', username: 'yo', displayName: 'Yo', stats: {} });
    return json(404, {});
  }) as unknown as typeof fetch;
  return urls;
}

async function open() {
  await renderRouter('./app', { initialUrl: '/inicio/diario' });
}

describe('Mi diario lector', () => {
  it('shows the current month with figures and reviews', async () => {
    mockApi();
    await open();
    expect(screen.getByText(formatDiaryMonth(THIS_MONTH))).toBeTruthy();
    expect(await screen.findByText('512')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByLabelText('2 libros terminados')).toBeTruthy();
    expect(screen.getByLabelText('512 páginas leídas')).toBeTruthy();
    expect(screen.getByLabelText('9 días de lectura')).toBeTruthy();
    expect(screen.getByText('Libros terminados')).toBeTruthy();
    expect(screen.getByText('Páginas leídas')).toBeTruthy();
    expect(screen.getByText('Días de lectura')).toBeTruthy();
    expect(screen.queryByText(/en total/)).toBeNull();
    expect(screen.getByText('Mis reseñas mensuales')).toBeTruthy();
    expect(screen.queryByText('Opiniones del mes')).toBeNull();
    expect(screen.getByText('Ficciones')).toBeTruthy();
    expect(screen.getByText('Jorge Luis Borges')).toBeTruthy();
    expect(screen.getByText('Laberintos mentales extraordinarios')).toBeTruthy();
    expect(screen.getByText(`3 ${formatDiaryMonth(THIS_MONTH).slice(0, 3).toLowerCase()}`)).toBeTruthy();
    expect(screen.queryByLabelText('Nueva entrada')).toBeNull();
    expect(screen.queryByText('Ver todas')).toBeNull();
  });

  it('shows the calendar with a pencil in the header', async () => {
    mockApi();
    await open();
    await screen.findByText('512');
    expect(JSON.stringify(screen.toJSON())).toContain('M14 22l.43-2.69');
  });

  it("sends the app's day so the server counts up to it", async () => {
    const urls = mockApi();
    await open();
    await screen.findByText('512');
    const today = toIsoDay(new Date());
    expect(urls.some((u) => u.includes(`month=${THIS_MONTH}&today=${today}`))).toBe(true);
  });

  it('cannot go past the current month', async () => {
    const urls = mockApi();
    await open();
    await screen.findByText('512');
    const next = screen.getByLabelText('Mes siguiente');
    expect(next.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(next);
    expect(screen.getByText(formatDiaryMonth(THIS_MONTH))).toBeTruthy();
    expect(urls.some((u) => u.includes(shiftMonth(THIS_MONTH, 1)))).toBe(false);
  });

  it('goes back a month and forward again', async () => {
    const urls = mockApi();
    await open();
    await screen.findByText('512');
    await fireEvent.press(screen.getByLabelText('Mes anterior'));
    expect(await screen.findByText(formatDiaryMonth(LAST_MONTH))).toBeTruthy();
    expect(urls.some((u) => u.includes(`month=${LAST_MONTH}`))).toBe(true);
    const next = screen.getByLabelText('Mes siguiente');
    expect(next.props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(next);
    expect(await screen.findByText(formatDiaryMonth(THIS_MONTH))).toBeTruthy();
  });

  it('says when a month has no reviews, and shows a review without text', async () => {
    mockApi((m) =>
      json(200, m === THIS_MONTH ? summary(m, { reviews: [] }) : summary(m, { reviews: [{ ...REVIEW, body: null }] })),
    );
    await open();
    expect(await screen.findByText('Este mes no hay reseñas.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Mes anterior'));
    expect(await screen.findByText('Ficciones')).toBeTruthy();
    expect(screen.queryByText('Laberintos mentales extraordinarios')).toBeNull();
  });

  it('offers to retry when loading fails', async () => {
    let fail = true;
    mockApi((m) => (fail ? json(500, {}) : json(200, summary(m))));
    await open();
    expect(await screen.findByText('No se pudo cargar tu diario')).toBeTruthy();
    expect(screen.getByText(formatDiaryMonth(THIS_MONTH))).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(await screen.findByText('512')).toBeTruthy();
  });

  it('opens the book of a review', async () => {
    mockApi();
    await open();
    await fireEvent.press(await screen.findByText('Ficciones'));
    expect(screen).toHavePathname('/biblioteca/b1');
  });
});
