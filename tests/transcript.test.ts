// Following an agent session that is longer than one read.
import { afterAll, expect, spyOn, test } from 'bun:test';
import { recoverAgents, runnerFor } from '../server/agents.ts';
import { AsideMcp, transcript } from '../server/aside.ts';
import { createCard, getCard, steps, updateCard } from '../server/store.ts';

// Stands in for Aside: runs the code it is sent, and `limit` counts from the start of the session, like in Aside.
let all: { role: string; timestamp: number; content: string }[] = [];
const say = (n: number, last = `step ${n}`) => Array.from({ length: n }, (_, i) => ({ role: 'assistant', timestamp: i + 1, content: i === n - 1 ? last : `step ${i + 1}` }));
const aside = { sessions: { get: () => ({ status: 'idle' }), messages: async (_id: string, o: { limit: number }) => all.slice(0, o.limit) } };
const repl = spyOn(AsideMcp.prototype, 'repl').mockImplementation(async (code) => {
  let text = '';
  await new Function('aside', 'console', `return (async () => { ${code} })()`)(aside, { log: (s: string) => { text += s; } });
  return { text, images: [], error: false };
});
afterAll(() => repl.mockRestore());

test('messages after the first 1,000 still arrive', async () => {
  all = say(1500);
  const got = await transcript('s1', 1000);
  expect(got.map((m) => m.i)).toEqual(Array.from({ length: 500 }, (_, i) => 1000 + i));
});

for (const n of [999, 1000, 2500]) {
  test(`a finished session of ${n} messages is read to its last word before its turn is judged`, async () => {
    all = say(n, 'ANSWER: WORD-1234\nDONE');
    const { id } = createCard({ title: `Long task ${n}` });
    updateCard(id, (c) => { c.column = 'working'; c.agent = { model: 'm', state: 'running', driver: 'agent', sessionId: `s${n}` }; });
    recoverAgents([getCard(id)!]); // as after a restart of the server
    await runnerFor(id)!.poll(true);
    const c = getCard(id)!;
    expect(c.agent!.state).toBe('finished');
    expect(c.answers.map((a) => a.value)).toEqual(['WORD-1234']);
    expect(steps(id).length).toBe(n);
  });
}
