const byId = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const deck = window.deck = new Reveal(document.querySelector('.reveal'));
const slides = Array.from(document.querySelectorAll('.slides > section'));
const nav = byId('deck-nav');
const intro = byId('intro');
const film = byId('intro-video');
const easing = 'cubicBezier(0.23,1,0.32,1)';
let container;
let formation;
let handoff;
let phaseTimer;
let videoTimer;
let inputMode = 'keyboard';

const pauseIntro = () => {
  clearTimeout(phaseTimer);
  clearTimeout(videoTimer);
  formation?.cancel();
  handoff?.cancel();
  container?.destroy();
};

function endIntro(animateTitle = true) {
  if (intro.hidden) return;
  pauseIntro();
  film.pause();
  intro.dataset.phase = 'complete';
  intro.hidden = true;
  nav.inert = false;
  document.querySelector('.reveal').inert = false;
  if (!reduced.matches && animateTitle && deck.getIndices().h === 0) {
    anime.animate('.cover-beat', {
      opacity: [0, 1], y: [22, 0], duration: 620, delay: anime.stagger(92),
      ease: easing, composition: 'replace'
    });
  }
}

function showVideo() {
  if (intro.hidden) return;
  intro.dataset.phase = 'video';
  film.defaultMuted = film.muted = true;
  videoTimer = setTimeout(() => endIntro(), 11000);
  film.play().then(() => {
    if (intro.hidden) return;
    handoff = anime.createTimeline({ defaults: { ease: easing } })
      .add('#intro-video', { opacity: [0, 1], scale: [1.048, 1], duration: 575 }, 0)
      .add('#particles, .opening-grid', { opacity: [1, 0], duration: 410 }, 65)
      .add('#film-matte', { opacity: [0, 1], duration: 550 }, 90);
    handoff.play();
    setTimeout(() => { container?.destroy(); container = undefined; }, 625);
  }, () => endIntro());
}

async function showParticles() {
  nav.inert = true;
  document.querySelector('.reveal').inert = true;
  const beganAt = performance.now();
  phaseTimer = setTimeout(showVideo, 3600);
  try {
    await loadSlim(tsParticles);
    if (intro.hidden || intro.dataset.phase !== 'particles') return;
    container = await tsParticles.load({
      id: 'particles',
      options: {
        fpsLimit: 50, detectRetina: false, fullScreen: { enable: false },
        particles: { number: { value: 0 }, move: { enable: false },
          shape: { type: 'circle' }, opacity: { value: 0.85 }
        }
      }
    });
    if (intro.hidden || intro.dataset.phase !== 'particles' || !container) {
      container?.destroy();
      return;
    }
    const tracks = [];
    const dims = container.canvas.size;
    const cx = dims.width * 0.5;
    const cy = dims.height * 0.485;
    const unit = Math.min(dims.width, dims.height);
    const random = anime.createSeededRandom(1537, 0, 1, 6);
    for (let i = 0; i < 720; i += 1) {
      const ratio = random();
      const spin = i * 2.3999632297;
      const ring = i % 4;
      const a = i * 0.43 + (random() - 0.5) * 0.19;
      const t = spin + (random() - 0.5) * 0.16;
      const distant = unit * (0.13 + random() * 0.59);
      const radii = [0.225, 0.275, 0.332, 0.37];
      const ringRadius = unit * (radii[ring] + (ratio - 0.5) * 0.023);
      const centered = i % 5 === 0;
      const core = Math.sqrt(random()) * unit * 0.077;
      const x = centered ? Math.cos(t) * core : Math.cos(a) * ringRadius;
      const y = centered ? Math.sin(t) * core : (Math.sin(a) * 0.53 + Math.cos(a) * 0.19) * ringRadius;
      const ox = cx + Math.cos(t) * distant;
      const oy = cy + Math.sin(t) * distant * 0.58;
      const p = container.particles.addParticle({ x:ox, y:oy }, {
        color: { value: centered ? '#f1f8d6' : (ring < 2 ? '#b7e89e' : '#71b691') },
        size: { value: centered ? (1.1 + 1.95 * ratio) : (0.7 + 1.7 * ratio) },
        opacity: { value: centered ? 0.88 : (0.45 + 0.48 * ratio) }
      });
      if (p) tracks.push({ p, ox, oy, x, y, spin:t, radius:distant, centered });
    }
    const state = { beat: 0 };
    formation = anime.animate(state, { beat: 1, duration: Math.max(500, 3600 - (performance.now()-beganAt)),
      ease: 'linear', onRender: () => {
        const pull = Math.min(state.beat / 0.44, 1);
        const collect = 1 - (1 - pull) ** 3;
        const expansion = Math.max(0, (state.beat - 0.57) / 0.43);
        const swell = 1 + 0.19 * Math.sin(expansion * Math.PI) + 0.23 * expansion ** 3;
        for (const {p,ox,oy,x,y,spin,radius,centered} of tracks) {
          const drift = expansion ** 4 * radius * (centered ? 0.045 : 0.19);
          p.position.x = ox + (cx+x*swell-ox)*collect + Math.cos(spin)*drift;
          p.position.y = oy + (cy+y*swell-oy)*collect + Math.sin(spin)*drift;
        }
      }
    });
  } catch (error) {
    console.warn('开场粒子未加载，继续播放短片。', error);
  }
}

const editable = target => target instanceof Element && !!target.closest('textarea,input,select,button,a,dialog,[contenteditable=true]');
const next = () => { deck.next(); updateNav(); };
const previous = () => { deck.prev(); updateNav(); };
const chapterStarts = [0, 5, 8, 10, 14];
function updateNav() {
  const index = deck.getIndices().h ?? 0;
  const currentChapter = chapterStarts.findLast(start => index >= start);
  byId('page-count').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(slides.length);
  document.querySelectorAll('[data-jump]').forEach(button => button.setAttribute('aria-current', String(Number(button.dataset.jump) === currentChapter)));
  byId('prev-slide').disabled = index === 0;
  byId('next-slide').disabled = index === slides.length - 1;
}

function slideEntered(event) {
  updateNav();
  const slide = event.currentSlide;
  const title = slide.querySelector('h2');
  if (inputMode === 'pointer' && !reduced.matches && title) {
    anime.animate(slide.querySelector('.slide-inner'), { opacity:[0.82,1], duration:210, ease:easing, composition:'replace' });
    anime.animate(title, { opacity:[0.62,1], y:[9,0], duration:240, ease:easing, composition:'replace' });
  }
  if (byId('lecture-notes').open) updateNotes();
}

function updateNotes() {
  const slide = deck.getCurrentSlide();
  byId('notes-title').textContent = '第 ' + (deck.getIndices().h + 1) + ' 页 · ' + slide.dataset.minutes + ' 分钟';
  byId('notes-body').textContent = slide.querySelector('.notes').textContent;
}

function toggleNotes() {
  const notes = byId('lecture-notes');
  if (notes.open) notes.close();
  else { updateNotes(); notes.showModal(); }
}

deck.initialize({
  width:1440,height:810,margin:0,minScale:0.12,maxScale:4,center:false,
  controls:false,progress:true,hash:true,history:false,respondToHashChanges:true,
  overview:false,keyboard:false,transition:'none',backgroundTransition:'none'
}).then(() => {
  updateNav();
  if (deck.getIndices().h === 0 && !reduced.matches) showParticles();
  else endIntro(false);
});
deck.on('slidechanged', slideEntered);
deck.on('fragmentshown', updateNav);
deck.on('fragmenthidden', updateNav);

byId('skip-intro').addEventListener('click', () => endIntro());
film.addEventListener('ended', () => endIntro());
film.addEventListener('error', () => { if (intro.dataset.phase === 'video') endIntro(); });
reduced.addEventListener('change', event => { if (event.matches) endIntro(false); });
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
  if (!intro.hidden) {
    if (event.key === 'Escape') endIntro();
    return;
  }
  if (editable(event.target) || byId('lecture-notes').open) return;
  inputMode = 'keyboard';
  if (event.key.toLowerCase() === 'n') { toggleNotes(); return; }
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
  event.preventDefault();
  (event.key === 'ArrowRight' ? next : previous)();
});
document.querySelector('.reveal').addEventListener('click', event => {
  if (!intro.hidden || editable(event.target) || getSelection()?.toString()) return;
  inputMode = 'pointer';
  next();
});
nav.querySelectorAll('button[data-jump]').forEach(button => button.addEventListener('click', event => {
  inputMode = event.detail ? 'pointer' : 'keyboard';
  deck.slide(Number(button.dataset.jump));
  updateNav();
  if (event.detail) button.blur();
}));
for (const [id, fn] of [['next-slide',next],['prev-slide',previous]]) {
  byId(id).addEventListener('click', event => {
    inputMode = event.detail ? 'pointer' : 'keyboard';
    fn();
    if (event.detail) event.currentTarget.blur();
  });
}
byId('notes-toggle').addEventListener('click', toggleNotes);
byId('notes-close').addEventListener('click', () => byId('lecture-notes').close());
byId('fullscreen').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (event.detail) button.blur();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    button.title = '此浏览器未允许页面全屏，可使用 F11';
  }
});
document.addEventListener('fullscreenchange', () => {
  byId('fullscreen').textContent = document.fullscreenElement ? '退出全屏' : '全屏';
  deck.layout();
});

const form = byId('prompt-fields');
const fields = [...form.querySelectorAll('textarea')];
const output = byId('prompt-output');
const status = byId('copy-status');
function composePrompt() {
  output.value = fields.map(field => {
    const value = field.value.trim();
    return value ? field.labels[0].firstChild.textContent.trim() + '：' + value : '';
  }).filter(Boolean).join('\n');
  status.textContent = '';
}
form.addEventListener('input', composePrompt);
byId('reset-prompt').addEventListener('click', () => {
  form.reset();
  composePrompt();
  status.textContent = '已恢复样例';
});
byId('copy-prompt').addEventListener('click', async () => {
  let copied = false;
  try {
    await navigator.clipboard.writeText(output.value);
    copied = true;
  } catch {
    output.select();
    try { copied = document.execCommand('copy'); } catch {}
    if (copied) byId('copy-prompt').focus();
  }
  status.textContent = copied ? '已复制' : '已选中，请按 Ctrl+C';
});
composePrompt();



