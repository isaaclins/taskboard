// Reading an agent's steps from a session longer than one read.
import { afterAll, expect, spyOn, test } from 'bun:test';
import { AsideMcp, transcript } from '../server/aside.ts';

// Stands in for Aside: runs the code it is sent, and `limit` counts from the start of the session, like in Aside.
const all = Array.from({ length: 2500 }, (_, i) => ({ role: 'assistant', timestamp: i, content: `step ${i}` }));
const aside = { sessions: { messages: async (_id: string, o: { limit: number }) => all.slice(0, o.limit) } };
const repl = spyOn(AsideMcp.prototype, 'repl').mockImplementation(async (code) => {
  let text = '';
  await new Function('aside', 'console', `return (async () => ${code})()`)(aside, { log: (s: string) => { text += s; } });
  return { text, images: [], error: false };
});
afterAll(() => repl.mockRestore());

test('steps after the first 1,000 messages still arrive', async () => {
  const got = await transcript('s1', 1000);
  expect(got[0]).toMatchObject({ i: 1000, items: [{ text: 'step 1000' }] });
});

test('following a session from the start reaches its last message, each one once', async () => {
  const seen: number[] = [];
  for (let from = 0, n = 0; n < 10; n++) { // the same way the runner asks again and again
    const got = await transcript('s1', from);
    if (!got.length) break;
    seen.push(...got.map((m) => m.i));
    from = got[got.length - 1].i + 1;
  }
  expect(seen).toEqual(all.map((_, i) => i));
});
