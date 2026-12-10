import { HOTSPOTS, SITE_INFO, TOUR_ORDER, UI_TEXT } from './data.js';
import { CasaNoaScene3D } from './scene3d.js';

// ============================================================================
// Application State
// ============================================================================
const state = {
  lang: detectInitialLang(),
  mode: '3d', // '3d' | 'aerial'
  isSunset: false,
  activeFilter: 'all',
  selectedId: null,
  tourActive: false,
  tourIndex: 0,
  directoryOpen: false,
  currentPhotoUrl: '',
};

let scene3d = null;
const pinEls3D = new Map();
const pinElsAerial = new Map();

function detectInitialLang() {
  const params = new URLSearchParams(window.location.search);
  const qLang = (params.get('lang') || '').toLowerCase();
  if (['en', 'es', 'de', 'nl'].includes(qLang)) return qLang;

  const navLang = (navigator.language || 'en').slice(0, 2).toLowerCase();
  if (['en', 'es', 'de', 'nl'].includes(navLang)) return navLang;
  return 'en';
}

// ============================================================================
// DOM References
// ============================================================================
const el = {
  app: document.getElementById('app'),
  viewport3D: document.getElementById('viewport-3d'),
  viewportAerial: document.getElementById('viewport-aerial'),
  canvas3D: document.getElementById('three-canvas'),
  loading3D: document.getElementById('loading-3d'),
  pins3DLayer: document.getElementById('pins-3d-layer'),
  pinsAerialLayer: document.getElementById('pins-aerial-layer'),

  // Top controls
  subtitle: document.getElementById('ui-subtitle'),
  btnMode3D: document.getElementById('btn-mode-3d'),
  btnModeAerial: document.getElementById('btn-mode-aerial'),
  lblMode3D: document.getElementById('lbl-mode-3d'),
  lblModeAerial: document.getElementById('lbl-mode-aerial'),
  btnLighting: document.getElementById('btn-lighting'),
  lblLighting: document.getElementById('lbl-lighting'),
  btnTour: document.getElementById('btn-tour'),
  lblTour: document.getElementById('lbl-tour'),
  btnWholeVilla: document.getElementById('btn-whole-villa'),
  lblWholeVilla: document.getElementById('lbl-whole-villa'),
  langButtons: document.querySelectorAll('.lang-btn'),

  // Filters & Directory
  filterButtons: document.querySelectorAll('.filter-chip[data-cat]'),
  filterAll: document.getElementById('filter-all'),
  filterAcc: document.querySelector('#filter-accommodation .cat-txt'),
  filterPool: document.querySelector('#filter-pool .cat-txt'),
  filterDining: document.querySelector('#filter-dining .cat-txt'),
  filterAccess: document.querySelector('#filter-access .cat-txt'),
  btnResetView: document.getElementById('btn-reset-view'),
  lblResetView: document.getElementById('lbl-reset-view'),
  interactionHint: document.getElementById('interaction-hint'),
  btnDirToggle: document.getElementById('btn-directory-toggle'),
  lblListToggle: document.getElementById('lbl-list-toggle'),
  dirPanel: document.getElementById('directory-panel'),
  btnCloseDir: document.getElementById('btn-close-directory'),
  dirTitle: document.getElementById('lbl-directory-title'),
  dirList: document.getElementById('directory-list'),
  lblCheckinKey: document.getElementById('lbl-checkin-key'),
  lblCheckoutKey: document.getElementById('lbl-checkout-key'),

  // Detail Drawer
  drawer: document.getElementById('detail-drawer'),
  btnCloseDrawer: document.getElementById('btn-close-drawer'),
  btnZoomPhoto: document.getElementById('btn-zoom-photo'),
  drawerPhoto: document.getElementById('drawer-photo'),
  drawerThumbs: document.getElementById('drawer-photo-thumbs'),
  drawerPinNum: document.getElementById('drawer-pin-num'),
  drawerBadge: document.getElementById('drawer-badge'),
  drawerTitle: document.getElementById('drawer-title'),
  drawerSpecs: document.getElementById('drawer-specs'),
  drawerSpecsGrid: document.getElementById('drawer-specs-grid'),
  lblFromPrice: document.getElementById('lbl-from-price'),
  drawerPrice: document.getElementById('drawer-price'),
  lblPerNight: document.getElementById('lbl-per-night'),
  drawerMinStay: document.getElementById('drawer-min-stay'),
  drawerDesc: document.getElementById('drawer-desc'),
  lblAmenitiesTitle: document.getElementById('lbl-amenities-title'),
  drawerAmenities: document.getElementById('drawer-amenities'),
  drawerSharedNote: document.getElementById('drawer-shared-note'),
  btnBookNow: document.getElementById('btn-book-now'),
  lblBookNow: document.getElementById('lbl-book-now'),
  btnWhatsApp: document.getElementById('btn-whatsapp'),
  lblWhatsApp: document.getElementById('lbl-whatsapp'),

  // Tour Stepper
  tourStepper: document.getElementById('tour-stepper'),
  btnTourPrev: document.getElementById('btn-tour-prev'),
  btnTourNext: document.getElementById('btn-tour-next'),
  lblPrevStop: document.getElementById('lbl-prev-stop'),
  lblNextStop: document.getElementById('lbl-next-stop'),
  tourStepCounter: document.getElementById('tour-step-counter'),

  // Whole Villa Modal
  wholeModal: document.getElementById('whole-villa-modal'),
  btnCloseWhole: document.getElementById('btn-close-whole'),
  wvTag: document.getElementById('wv-tag'),
  wvTitle: document.getElementById('wv-title'),
  wvDesc: document.getElementById('wv-desc'),
  wvSpecs: document.getElementById('wv-specs'),
  wvPriceFrom: document.getElementById('wv-price-from'),
  wvPrice: document.getElementById('wv-price'),
  wvPriceUnit: document.getElementById('wv-price-unit'),
  wvMin: document.getElementById('wv-min'),
  wvBookLink: document.getElementById('wv-book-link'),
  wvBookLbl: document.getElementById('wv-book-lbl'),
  wvWaLink: document.getElementById('wv-wa-link'),
  wvWaLbl: document.getElementById('wv-wa-lbl'),

  // Photo Lightbox
  lightbox: document.getElementById('lightbox-modal'),
  btnCloseLightbox: document.getElementById('btn-close-lightbox'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxCaption: document.getElementById('lightbox-caption'),
};

// ============================================================================
// Pin Creation & Synchronization
// ============================================================================
function createPins() {
  HOTSPOTS.forEach((spot) => {
    // 3D Floating Pin
    const pin3D = document.createElement('button');
    pin3D.className = 'map-pin';
    pin3D.dataset.id = spot.id;
    pin3D.dataset.cat = spot.category;
    pin3D.innerHTML = `<span class="pin-num">${spot.id}</span><span class="pin-label"></span>`;
    pin3D.addEventListener('click', (e) => {
      e.stopPropagation();
      selectHotspot(spot.id, { fromTour: false });
    });
    el.pins3DLayer.appendChild(pin3D);
    pinEls3D.set(spot.id, pin3D);

    // 2D Aerial Pin positioned precisely over aerial-map.jpg
    const pin2D = document.createElement('button');
    pin2D.className = 'map-pin';
    pin2D.dataset.id = spot.id;
    pin2D.dataset.cat = spot.category;
    pin2D.style.left = `${spot.aerialPos.x}%`;
    pin2D.style.top = `${spot.aerialPos.y}%`;
    pin2D.innerHTML = `<span class="pin-num">${spot.id}</span><span class="pin-label"></span>`;
    pin2D.addEventListener('click', (e) => {
      e.stopPropagation();
      selectHotspot(spot.id, { fromTour: false });
    });
    el.pinsAerialLayer.appendChild(pin2D);
    pinElsAerial.set(spot.id, pin2D);
  });
}

function updatePinLabelsAndStates() {
  HOTSPOTS.forEach((spot) => {
    const c = spot.content[state.lang];
    const isMatch = state.activeFilter === 'all' || spot.category === state.activeFilter;
    const isSelected = state.selectedId === spot.id;

    [pinEls3D.get(spot.id), pinElsAerial.get(spot.id)].forEach((pin) => {
      if (!pin) return;
      pin.querySelector('.pin-label').textContent = c.shortTitle;
      pin.title = `${spot.id}. ${c.title}`;
      pin.classList.toggle('active', isSelected);
      pin.classList.toggle('dimmed', !isMatch && !isSelected);
    });
  });

  if (scene3d) {
    scene3d.highlightHotspot(state.selectedId);
  }
}

function sync3DPinPositions() {
  if (!scene3d || state.mode !== '3d') return;
  const placed = [];

  HOTSPOTS.forEach((spot) => {
    const pin = pinEls3D.get(spot.id);
    if (!pin) return;
    const p = scene3d.projectToScreen(spot.pos3d);
    if (!p.visible) {
      pin.classList.add('hidden-pin');
      return;
    }
    pin.classList.remove('hidden-pin');
    const w = pin.offsetWidth || 110;
    const h = pin.offsetHeight || 28;
    placed.push({ pin, x: p.x, y: p.y, w, h, id: spot.id });
  });

  // Gentle 2D collision avoidance so neighboring pins (e.g. 11/12/13) never overlap
  placed.sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const minDx = (a.w + b.w) * 0.5 + 8;
        const minDy = (a.h + b.h) * 0.5 + 6;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
          const push = (minDy - Math.abs(dy)) * 0.55;
          if (dy >= 0) {
            a.y -= push;
            b.y += push;
          } else {
            a.y += push;
            b.y -= push;
          }
        }
      }
    }
  }

  for (let i = 0; i < placed.length; i++) {
    const item = placed[i];
    item.pin.style.left = `${item.x}px`;
    item.pin.style.top = `${item.y}px`;
  }
}

// ============================================================================
// Localization Rendering (EN / ES / DE / NL)
// ============================================================================
function localizeBookingUrl(url) {
  if (state.lang === 'es') {
    return url.replace('/en/', '/es/').replace(/\/en$/, '/es');
  }
  return url;
}

function buildWhatsAppUrl(spaceTitle) {
  const greetings = {
    en: `Hello Casa Noa Jávea! I am viewing "${spaceTitle}" on the interactive estate map and would like more information.`,
    es: `¡Hola Casa Noa Jávea! Estoy viendo "${spaceTitle}" en el mapa interactivo y me gustaría recibir más información.`,
    de: `Hallo Casa Noa Jávea! Ich sehe mir gerade "${spaceTitle}" auf der interaktiven Karte an und hätte gerne mehr Informationen.`,
    nl: `Hallo Casa Noa Jávea! Ik bekijk "${spaceTitle}" op de interactieve kaart en ontvang graag meer informatie.`,
  };
  return `${SITE_INFO.whatsappUrl}?text=${encodeURIComponent(greetings[state.lang])}`;
}

function applyLanguage() {
  const t = UI_TEXT[state.lang];
  document.documentElement.lang = state.lang;

  el.subtitle.textContent = t.subtitle;
  el.lblMode3D.textContent = t.mode3D;
  el.lblModeAerial.textContent = t.modeAerial;
  el.lblLighting.textContent = state.isSunset ? t.dayMode : t.sunsetMode;
  el.lblTour.textContent = state.tourActive ? t.stopTour : t.startTour;
  el.lblWholeVilla.textContent = t.wholeVillaBtn;

  el.filterAll.textContent = t.allFilter;
  el.filterAcc.textContent = t.catAccommodation;
  el.filterPool.textContent = t.catPool;
  el.filterDining.textContent = t.catDining;
  el.filterAccess.textContent = t.catAccess;
  el.lblResetView.textContent = t.resetView;
  el.lblListToggle.textContent = t.listToggle;
  el.interactionHint.textContent = state.mode === '3d' ? t.hint3D : t.hintAerial;

  el.dirTitle.textContent = t.exploreEstate;
  el.lblCheckinKey.textContent = t.checkInLabel;
  el.lblCheckoutKey.textContent = t.checkOutLabel;

  el.lblFromPrice.textContent = t.fromPrice;
  el.lblPerNight.textContent = t.perNight;
  el.lblAmenitiesTitle.textContent = t.amenitiesTitle;
  el.lblBookNow.textContent = t.bookNow;
  el.lblWhatsApp.textContent = t.askWhatsApp;
  el.lblPrevStop.textContent = t.prevStop;
  el.lblNextStop.textContent = t.nextStop;
  el.drawerSharedNote.textContent = t.sharedNote;

  // Whole Villa Modal localization
  el.wvTag.textContent = t.wholeVillaTag;
  el.wvTitle.textContent = t.wholeVillaTitle;
  el.wvDesc.textContent = t.wholeVillaDesc;
  el.wvPriceFrom.textContent = t.fromPrice;
  el.wvPrice.textContent = t.wholeVillaPrice;
  el.wvPriceUnit.textContent = t.perNight;
  el.wvMin.textContent = t.wholeVillaMin;
  el.wvBookLink.href = t.wholeVillaUrl;
  el.wvBookLbl.textContent = t.bookNow;
  el.wvWaLink.href = buildWhatsAppUrl(t.wholeVillaTitle);
  el.wvWaLbl.textContent = t.askWhatsApp;
  el.wvSpecs.innerHTML = t.wholeVillaSpecs
    .map((s) => `<div class="wv-spec-card"><strong>${s.value}</strong><span>${s.label}</span></div>`)
    .join('');

  el.langButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === state.lang);
  });

  renderDirectoryList();
  updatePinLabelsAndStates();

  if (state.selectedId !== null) {
    renderDrawerContent(state.selectedId);
  }
}

// ============================================================================
// Directory & Detail Drawer
// ============================================================================
function renderDirectoryList() {
  el.dirList.innerHTML = HOTSPOTS.map((spot) => {
    const c = spot.content[state.lang];
    const activeClass = state.selectedId === spot.id ? 'active' : '';
    return `
      <button class="dir-item ${activeClass}" data-id="${spot.id}">
        <img class="dir-thumb" src="${spot.photo}" alt="${c.shortTitle}" loading="lazy" />
        <div class="dir-info">
          <span class="dir-item-title">${c.title}</span>
          <span class="dir-item-badge">${c.badge}</span>
        </div>
        <span class="dir-num" data-cat="${spot.category}">${spot.id}</span>
      </button>
    `;
  }).join('');

  el.dirList.querySelectorAll('.dir-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      selectHotspot(id, { fromTour: false });
      if (window.innerWidth <= 820) toggleDirectory(false);
    });
  });
}

function selectHotspot(id, { fromTour = false } = {}) {
  const spot = HOTSPOTS.find((h) => h.id === id);
  if (!spot) return;

  state.selectedId = id;
  if (!fromTour && state.tourActive) {
    const idx = TOUR_ORDER.indexOf(id);
    if (idx !== -1) state.tourIndex = idx;
  }

  renderDrawerContent(id);
  el.drawer.classList.add('open');
  updatePinLabelsAndStates();
  renderDirectoryList();

  // Smoothly fly 3D camera to the selected space
  if (scene3d && state.mode === '3d') {
    scene3d.flyTo(spot.cam3d.pos, spot.cam3d.target, 1.05);
  }
}

function renderDrawerContent(id) {
  const spot = HOTSPOTS.find((h) => h.id === id);
  if (!spot) return;
  const c = spot.content[state.lang];
  const t = UI_TEXT[state.lang];

  state.currentPhotoUrl = spot.photo;
  el.drawerPhoto.src = spot.photo;
  el.drawerPhoto.alt = c.title;
  el.drawerPinNum.textContent = spot.id;
  el.drawerBadge.textContent = c.badge;
  el.drawerTitle.textContent = c.title;
  el.drawerDesc.textContent = c.description;

  // Color match pin badge
  const catColors = {
    accommodation: 'var(--terracotta)',
    pool: 'var(--pool-blue)',
    dining: 'var(--olive)',
    access: 'var(--slate-blue)',
  };
  el.drawerPinNum.style.background = catColors[spot.category] || 'var(--teal)';

  // Secondary photo thumbnails if present
  el.drawerThumbs.innerHTML = '';
  if (spot.secondaryPhoto) {
    const photos = [spot.photo, spot.secondaryPhoto];
    photos.forEach((src, i) => {
      const btn = document.createElement('button');
      btn.className = `photo-thumb-btn ${i === 0 ? 'active' : ''}`;
      btn.innerHTML = `<img src="${src}" alt="" />`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.currentPhotoUrl = src;
        el.drawerPhoto.src = src;
        el.drawerThumbs.querySelectorAll('.photo-thumb-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
      el.drawerThumbs.appendChild(btn);
    });
  }

  // Accommodation specs box
  if (spot.specs) {
    el.drawerSpecs.classList.remove('hidden');
    el.drawerSpecsGrid.innerHTML = `
      <div class="spec-cell"><span class="spec-val">${spot.specs.guests}</span><span class="spec-lbl">${t.guests}</span></div>
      <div class="spec-cell"><span class="spec-val">${spot.specs.bedrooms}</span><span class="spec-lbl">${t.bedrooms}</span></div>
      <div class="spec-cell"><span class="spec-val">${spot.specs.bathrooms}</span><span class="spec-lbl">${t.bathrooms}</span></div>
      <div class="spec-cell"><span class="spec-val">${spot.specs.area}</span><span class="spec-lbl">${t.area}</span></div>
    `;
    el.drawerPrice.textContent = spot.specs.price;
    const nUnit = spot.specs.minNights === 1 ? t.night : t.nights;
    el.drawerMinStay.textContent = `${t.minStay}: ${spot.specs.minNights} ${nUnit}`;
  } else {
    el.drawerSpecs.classList.add('hidden');
  }

  // Amenities
  el.drawerAmenities.innerHTML = c.amenities
    .map((item) => `<span class="amenity-chip">${item}</span>`)
    .join('');

  // CTAs
  el.btnBookNow.href = localizeBookingUrl(spot.bookingUrl);
  el.btnWhatsApp.href = buildWhatsAppUrl(c.title);

  // Tour stepper visibility & progress
  el.tourStepper.classList.toggle('hidden', !state.tourActive);
  if (state.tourActive) {
    el.tourStepCounter.textContent = t.stepOf
      .replace('{cur}', String(state.tourIndex + 1))
      .replace('{total}', String(TOUR_ORDER.length));
  }
}

function closeDrawer() {
  el.drawer.classList.remove('open');
  state.selectedId = null;
  if (state.tourActive) stopTour();
  updatePinLabelsAndStates();
  renderDirectoryList();
}

// ============================================================================
// Mode, Lighting, Guided Tour, Directory, Modals
// ============================================================================
function setMode(mode) {
  state.mode = mode;
  el.app.classList.toggle('mode-3d', mode === '3d');
  el.app.classList.toggle('mode-aerial', mode === 'aerial');
  el.viewport3D.classList.toggle('active', mode === '3d');
  el.viewportAerial.classList.toggle('active', mode === 'aerial');
  el.btnMode3D.classList.toggle('active', mode === '3d');
  el.btnModeAerial.classList.toggle('active', mode === 'aerial');
  el.btnMode3D.setAttribute('aria-selected', String(mode === '3d'));
  el.btnModeAerial.setAttribute('aria-selected', String(mode === 'aerial'));

  if (scene3d) {
    scene3d.isActive = mode === '3d';
    if (mode === '3d') {
      scene3d._handleResize();
    }
  }
  const t = UI_TEXT[state.lang];
  el.interactionHint.textContent = mode === '3d' ? t.hint3D : t.hintAerial;
}

function toggleLighting() {
  state.isSunset = !state.isSunset;
  el.btnLighting.classList.toggle('sunset-active', state.isSunset);
  if (scene3d) scene3d.setSunsetMode(state.isSunset);
  const t = UI_TEXT[state.lang];
  el.lblLighting.textContent = state.isSunset ? t.dayMode : t.sunsetMode;
}

function startTour() {
  state.tourActive = true;
  state.tourIndex = 0;
  state.activeFilter = 'all';
  el.filterButtons.forEach((b) => b.classList.toggle('active', b.dataset.cat === 'all'));
  el.btnTour.classList.add('tour-active');
  el.lblTour.textContent = UI_TEXT[state.lang].stopTour;
  selectHotspot(TOUR_ORDER[0], { fromTour: true });
}

function stopTour() {
  state.tourActive = false;
  el.btnTour.classList.remove('tour-active');
  el.lblTour.textContent = UI_TEXT[state.lang].startTour;
  el.tourStepper.classList.add('hidden');
}

function stepTour(delta) {
  if (!state.tourActive) return;
  state.tourIndex = (state.tourIndex + delta + TOUR_ORDER.length) % TOUR_ORDER.length;
  selectHotspot(TOUR_ORDER[state.tourIndex], { fromTour: true });
}

function toggleDirectory(force) {
  state.directoryOpen = typeof force === 'boolean' ? force : !state.directoryOpen;
  el.dirPanel.classList.toggle('open', state.directoryOpen);
  el.btnDirToggle.classList.toggle('open', state.directoryOpen);
}

function openLightbox() {
  if (!state.currentPhotoUrl) return;
  const spot = HOTSPOTS.find((h) => h.id === state.selectedId);
  el.lightboxImg.src = state.currentPhotoUrl;
  el.lightboxCaption.textContent = spot ? `${spot.id}. ${spot.content[state.lang].title}` : '';
  el.lightbox.classList.remove('hidden');
}

// ============================================================================
// Event Wiring & Bootstrap
// ============================================================================
function wireEvents() {
  el.btnMode3D.addEventListener('click', () => setMode('3d'));
  el.btnModeAerial.addEventListener('click', () => setMode('aerial'));
  el.btnLighting.addEventListener('click', toggleLighting);

  el.btnTour.addEventListener('click', () => {
    if (state.tourActive) {
      stopTour();
      if (scene3d) scene3d.resetView();
    } else {
      startTour();
    }
  });
  el.btnTourPrev.addEventListener('click', () => stepTour(-1));
  el.btnTourNext.addEventListener('click', () => stepTour(1));

  el.langButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      applyLanguage();
    });
  });

  el.filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeFilter = btn.dataset.cat;
      el.filterButtons.forEach((b) => b.classList.toggle('active', b === btn));
      updatePinLabelsAndStates();
    });
  });

  el.btnResetView.addEventListener('click', () => {
    closeDrawer();
    if (scene3d) scene3d.resetView();
  });

  el.btnDirToggle.addEventListener('click', () => toggleDirectory());
  el.btnCloseDir.addEventListener('click', () => toggleDirectory(false));
  el.btnCloseDrawer.addEventListener('click', closeDrawer);

  // Lightbox
  el.drawerPhoto.addEventListener('click', openLightbox);
  el.btnZoomPhoto.addEventListener('click', openLightbox);
  el.btnCloseLightbox.addEventListener('click', () => el.lightbox.classList.add('hidden'));
  el.lightbox.addEventListener('click', (e) => {
    if (e.target === el.lightbox) el.lightbox.classList.add('hidden');
  });

  // Whole Villa Modal
  el.btnWholeVilla.addEventListener('click', () => el.wholeModal.classList.remove('hidden'));
  el.btnCloseWhole.addEventListener('click', () => el.wholeModal.classList.add('hidden'));
  el.wholeModal.addEventListener('click', (e) => {
    if (e.target === el.wholeModal) el.wholeModal.classList.add('hidden');
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.lightbox.classList.contains('hidden')) {
        el.lightbox.classList.add('hidden');
      } else if (!el.wholeModal.classList.contains('hidden')) {
        el.wholeModal.classList.add('hidden');
      } else if (state.selectedId !== null) {
        closeDrawer();
      } else if (state.directoryOpen) {
        toggleDirectory(false);
      }
    } else if (state.tourActive && e.key === 'ArrowRight') {
      stepTour(1);
    } else if (state.tourActive && e.key === 'ArrowLeft') {
      stepTour(-1);
    }
  });
}

function init() {
  createPins();
  wireEvents();
  applyLanguage();

  try {
    scene3d = new CasaNoaScene3D(el.canvas3D, HOTSPOTS, () => {
      setTimeout(() => el.loading3D.classList.add('hidden'), 180);
    });

    const animate = () => {
      requestAnimationFrame(animate);
      scene3d.update(sync3DPinPositions);
    };
    animate();
  } catch (err) {
    console.warn('3D WebGL unavailable, switching to Aerial Map view:', err);
    el.loading3D.classList.add('hidden');
    setMode('aerial');
  }
}

init();
