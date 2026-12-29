// Notes of an open card while a teammate changes them.
import './dom.ts';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import type { Root } from 'react-dom/client';
import type { Card } from '../../shared/types.ts';

// Loaded here and not above, because React checks once, when it loads, what the page can do.
const { MotionGlobalConfig } = await import('framer-motion');
const { createRoot } = await import('react-dom/client');
const { CardDialog } = await import('../src/components/CardDialog.tsx');
const { useStore } = await import('../src/state/store.ts');

const card = (p: Partial<Card>): Card => ({
  id: 'c1', title: 'Cookie jar', task: 'Find it', screenshotText: '', link: '', column: 'todo', position: 0, people: [], screenshots: [],
  agent: null, answers: [], allAnswered: false, answer: null, answerBy: null, answerAt: null, entered: {}, notes: 'old', createdAt: 0, updatedAt: 0, ...p,
});
const tick = () => new Promise((r) => setTimeout(r, 30));
const teammate = async (p: Partial<Card>) => { useStore.getState().apply({ type: 'card', card: card(p) }); await tick(); };

MotionGlobalConfig.skipAnimations = true;

let root: Root;
let saved: unknown[];
let server: Promise<unknown>; // answers once this is done
let offline = false;
beforeEach(async () => {
  saved = [];
  server = Promise.resolve();
  offline = false;
  useStore.setState({
    me: { login: 'maya', name: 'Maya', color: '#f59e0b', role: 'owner', online: true },
    cards: { c1: card({}) }, openCardId: 'c1',
    transport: {
      async request(method: string, path: string, body: any) {
        if (method !== 'PATCH') return [];
        saved.push(body);
        await server;
        if (offline) throw new Error('offline');
        return { ...useStore.getState().cards[path.split('/').pop()!], ...body };
      },
    } as any,
  });
  root = createRoot(document.body.appendChild(document.createElement('div')));
  root.render(<CardDialog />);
  await tick();
});
afterEach(() => { root.unmount(); document.body.innerHTML = ''; });

const field = () => document.querySelector<HTMLTextAreaElement>('textarea[placeholder^="Anything the team"]')!;
const type = async (el: HTMLInputElement | HTMLTextAreaElement, text: string) => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, text); // like typing, past React's own setter
  el.dispatchEvent(new Event('input', { bubbles: true }));
  await tick();
};
const clickInAndOut = async () => { field().focus(); await tick(); field().blur(); await tick(); };

test('clicking in and out of the notes keeps what a teammate wrote', async () => {
  await teammate({ notes: 'new from Theo' });
  await clickInAndOut();
  expect(saved).toEqual([]);
  expect(field().value).toBe('new from Theo');
});

test('a teammate saves while my cursor is already in the notes', async () => {
  field().focus();
  await teammate({ notes: 'new from Theo' });
  field().blur();
  await tick();
  expect(saved).toEqual([]);
  expect(field().value).toBe('new from Theo');
});

test('what I type is saved once, and the field follows the card again afterwards', async () => {
  field().focus();
  await type(field(), 'mine');
  field().blur();
  await tick();
  expect(saved).toEqual([{ notes: 'mine' }]);
  await teammate({ notes: 'mine, and Theo' });
  expect(field().value).toBe('mine, and Theo');
});

test('typing something and taking it back saves nothing over a teammate', async () => {
  field().focus();
  await type(field(), 'old!');
  await teammate({ notes: 'new from Theo' });
  await type(field(), 'old');
  field().blur();
  await tick();
  expect(saved).toEqual([]);
  expect(field().value).toBe('new from Theo');
});

test('a slow save of one card leaves what I type on the next card alone', async () => {
  let answer = () => {};
  server = new Promise<void>((r) => { answer = r; });
  field().focus();
  await type(field(), 'done');
  field().blur();
  await tick();
  useStore.setState((s) => ({ cards: { ...s.cards, c2: card({ id: 'c2', notes: 'second' }) }, openCardId: 'c2' }));
  await new Promise((r) => setTimeout(r, 100));
  field().focus();
  await type(field(), 'done');
  answer();
  await tick();
  expect(field().value).toBe('done');
  field().blur();
  await tick();
  expect(saved).toEqual([{ notes: 'done' }, { notes: 'done' }]);
  expect(useStore.getState().cards.c2.notes).toBe('done');
});

test('going back to the old text while my first edit is still saving is saved too', async () => {
  let answer = () => {};
  server = new Promise<void>((r) => { answer = r; });
  field().focus();
  await type(field(), 'mine');
  field().blur();
  await tick();
  field().focus();
  await type(field(), 'old');
  answer();
  await tick();
  expect(field().value).toBe('old');
  field().blur();
  await tick();
  expect(saved).toEqual([{ notes: 'mine' }, { notes: 'old' }]);
  expect(field().value).toBe('old');
});

test('a failed save keeps my text, and leaving the field again saves it', async () => {
  offline = true;
  field().focus();
  await type(field(), 'mine');
  field().blur();
  await tick();
  expect(field().value).toBe('mine');
  offline = false;
  await clickInAndOut();
  expect(saved).toEqual([{ notes: 'mine' }, { notes: 'mine' }]);
  expect(useStore.getState().cards.c1.notes).toBe('mine');
});

for (const [what, open, key] of [['title', 'h2', 'title'], ['task', '.whitespace-pre-wrap', 'task']] as const) {
  test(`opening the ${what} for editing and leaving it keeps a teammate's change`, async () => {
    document.querySelector(open)!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tick();
    const el = document.activeElement as HTMLInputElement;
    expect(['INPUT', 'TEXTAREA']).toContain(el.tagName);
    await teammate({ [key]: 'changed by Theo' });
    el.blur();
    await tick();
    expect(saved).toEqual([]);
  });
}
