/* ---------- Full screen ----------
   Phones go full screen by themselves when a match starts, so turning to landscape shows no browser bars.
   Browsers only allow it right after a touch, so it hangs on the buttons and on the first touch in the match.
   iPhones have no full screen for web pages: there the way in is the Home Screen, which opens without bars. */
const Full = {
  auto: true, root: document.documentElement,
  can: !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
  get on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  get app() { return navigator.standalone === true || matchMedia('(display-mode: fullscreen)').matches && !this.on || matchMedia('(display-mode: standalone)').matches; },
  get iphone() { return /iPhone|iPod/.test(navigator.userAgent); },
  enter() { if (!this.can || this.on || this.app) return; try { const r = this.root.requestFullscreen ? this.root.requestFullscreen({ navigationUI: 'hide' }) : this.root.webkitRequestFullscreen(); r && r.catch && r.catch(() => { }); } catch (e) { } },
  leave() { try { const r = (document.exitFullscreen || document.webkitExitFullscreen).call(document); r && r.catch && r.catch(() => { }); } catch (e) { } },
  toggle() { if (this.on) { this.auto = false; this.leave(); } else { this.auto = true; this.enter(); } },
  sync() { const guide = !this.can && this.iphone && !this.app && Net.kind === 'rtc', show = this.can && !this.app; $('fullBtn').hidden = !show || this.on; $('full').hidden = !show; $('full').textContent = this.on ? 'Exit full screen' : 'Full screen'; $('fullOpen').hidden = !show && !guide; $('fullOpen').textContent = this.on ? 'Exit full screen' : 'Full screen'; },
};
panels.push('home');
on('fullBtn', () => Full.toggle()); on('full', () => Full.toggle()); on('fullOpen', () => Full.can ? Full.toggle() : show('home')); on('homeBack', () => show('menu'));
// any button that leads into a match, then any touch during one
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && touchy && Full.auto && G.mode !== 'menu' && !['pauseBtn', 'full', 'fullBtn'].includes(b.id)) Full.enter(); });
cv.addEventListener('pointerup', e => { if (e.pointerType === 'touch' && Full.auto && G.mode !== 'menu') Full.enter(); });
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => {
  if (!Full.on && G.mode !== 'menu' && !document.hidden) Full.auto = false;      // they left on purpose, so don't drag them back in
  Full.sync(); setTimeout(resize, 60); setTimeout(resize, 400);
});
addEventListener('orientationchange', () => { setTimeout(resize, 200); setTimeout(resize, 600); });      // some phones report the new size late
Full.sync();
