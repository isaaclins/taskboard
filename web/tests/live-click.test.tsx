// Take over: where a click on the live picture ends up in the agent's tab.
import './dom.ts';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import type { Root } from 'react-dom/client';

// Loaded here and not above, because React checks once, when it loads, what the page can do.
const { MotionGlobalConfig } = await import('framer-motion');
const { createRoot } = await import('react-dom/client');
const { LiveImage } = await import('../src/components/LiveImage.tsx');
const { useStore } = await import('../src/state/store.ts');
MotionGlobalConfig.skipAnimations = true;

// Measured in Chromium with a 1920x900 window: the box is wider than the 1280x800 picture in it.
const wide = { left: 49, top: 118, width: 1448, height: 764 };
const pictureWidth = 764 * 1.6, bar = (1448 - pictureWidth) / 2;

let root: Root;
let sent: any[];
const tick = () => new Promise((r) => setTimeout(r, 30));
const setSize = (w: number, h: number) => Object.defineProperties(document.querySelector('img')!, { naturalWidth: { value: w, configurable: true }, naturalHeight: { value: h, configurable: true } });
const open = async (box: typeof wide) => {
  sent = [];
  useStore.setState({ transport: { live: (_c: string, _f: number, _w: number, h: any) => { h.onFrame(new Blob(['x'])); return { send: (i: any) => sent.push(i), close() {} }; } } as any });
  root = createRoot(document.body.appendChild(document.createElement('div')));
  root.render(<LiveImage cardId="c1" fps={15} width={1280} interactive imgClassName="object-contain" />);
  await tick();
  const img = document.querySelector('img')!;
  setSize(1280, 800);
  img.dispatchEvent(new Event('load'));
  img.parentElement!.getBoundingClientRect = () => box as DOMRect;
  sent.length = 0;
};
const at = (type: string, x: number, y: number) => {
  document.querySelector('img')!.parentElement!.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y } as any));
  return sent.filter((i) => i.type !== 'fps').at(-1);
};
const createURL = URL.createObjectURL, revokeURL = URL.revokeObjectURL;
beforeEach(() => { URL.createObjectURL = () => 'data:,'; URL.revokeObjectURL = () => {}; });
afterEach(() => { root.unmount(); document.body.innerHTML = ''; URL.createObjectURL = createURL; URL.revokeObjectURL = revokeURL; });

for (const f of [0.02, 0.5, 0.98]) {
  test(`1920x900 window: a click at ${f * 100}% of the picture's width is sent as ${f}`, async () => {
    await open(wide);
    const p = at('click', wide.left + bar + pictureWidth * f, wide.top + 764 * 0.3);
    expect(p.type).toBe('click');
    expect(p.x).toBeCloseTo(f, 5);
    expect(p.y).toBeCloseTo(0.3, 5);
  });
}

test('the empty bars beside the picture are not part of it', async () => {
  await open(wide);
  for (const type of ['click', 'mousemove', 'wheel'])
    for (const x of [wide.left + 5, wide.left + wide.width - 5]) expect(at(type, x, 300)).toBeUndefined();
});

test('a box taller than the picture: the picture sits at the top', async () => {
  await open({ left: 0, top: 0, width: 800, height: 900 });
  expect(at('click', 400, 250)).toMatchObject({ type: 'click', x: 0.5, y: 0.5 });
  expect(at('click', 400, 700).y).toBe(0.5); // below the picture: nothing new is sent
});

test('a click while the next frame is still loading is not lost', async () => {
  await open(wide);
  setSize(0, 0);
  expect(at('click', wide.left + wide.width / 2, wide.top + 382)).toMatchObject({ type: 'click', x: 0.5, y: 0.5 });
});
