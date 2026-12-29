// A browser-like page for component tests. Import this first, and React and the components with `await import` after it:
// they look for `window` when they load.
import { Window } from 'happy-dom';

const win = new Window({ url: 'http://localhost/' }) as any;
for (const k of Object.getOwnPropertyNames(win)) if (!(k in globalThis)) (globalThis as any)[k] = win[k];
Object.assign(globalThis, { window: win, document: win.document, navigator: win.navigator, Event: win.Event });
delete win.Element.prototype.animate; // tests look at the result, not at the motion
win.document.oninput = null; // React checks for this before it listens to typing
