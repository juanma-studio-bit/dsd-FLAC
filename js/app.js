/**
 * DSD / FLAC COLLECTION
 */
(function () {
  'use strict';

  const PAGE_SIZE = 96;

  const QUALITY_RANK = {
    DSD1024: 100,
    DSD512: 95,
    DSD256: 85,
    DXD: 78,
    '24BIT-352.8KHZ': 78,
    DSD128: 70,
    DSD64: 60,
    '24BIT-192KHZ': 55,
    '24BIT-176.4KHZ': 52,
    '24BIT-96KHZ': 45,
    '24BIT-88.2KHZ': 42,
    '24BIT-48KHZ': 35,
    '24BIT-44.1KHZ': 32,
    '16BIT-44.1KHZ': 25,
    FLAC: 20,
    DSD: 50,
  };

  const THEME_META = {
    hdtt: {
      icon: '📼',
      shortLabel: 'HDTT',
      sub: 'HIGH DEFINITION AUDIOPHILE ARCHIVE',
    },
    rgb: {
      icon: '💡',
      shortLabel: 'RGB',
      sub: 'PULSING RGB HI-RES AUDIO VAULT',
    },
    rpg: {
      icon: '⚔️',
      shortLabel: 'RPG',
      sub: 'AUDIOPHILE GRIMOIRE · DSD / DXD / FLAC',
    },
    crimson: {
      icon: '🔴',
      shortLabel: 'Dark',
      sub: 'HI-RES AUDIOPHILE ARCHIVE',
    },
    cyberpunk: {
      icon: '⚡',
      shortLabel: 'Cyber',
      sub: 'NEURAL AUDIO MATRIX · DSD / DXD',
    },
    studio: {
      icon: '💿',
      shortLabel: 'Studio',
      sub: 'MASTER HI-RES RECORD LABEL ARCHIVE',
    },
  };

  const state = {
    catalog: { version: 1, generatedAt: '', labels: [], albums: [] },
    filtered: [],
    page: 1,
    search: '',
    label: '',
    genre: '',
    quality: '',
    sort: 'recent',
    quick: '',
    activeTag: '',
    currentModalIndex: -1,
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    brandTitle: $('brandTitle'),
    brandSub: $('brandSub'),
    statAlbums: $('statAlbums'),
    statLabels: $('statLabels'),
    statGenres: $('statGenres'),
    statFormats: $('statFormats'),

    themeDropdown: $('themeDropdown'),
    themeDropdownBtn: $('themeDropdownBtn'),
    themeDropdownMenu: $('themeDropdownMenu'),
    themeTriggerIcon: $('themeTriggerIcon'),
    themeTriggerLabel: $('themeTriggerLabel'),

    searchInput: $('searchInput'),
    searchClear: $('searchClear'),
    labelFilter: $('labelFilter'),
    genreFilter: $('genreFilter'),
    qualityFilter: $('qualityFilter'),
    sortFilter: $('sortFilter'),
    quickChips: $('quickChips'),
    activeTagBadge: $('activeTagBadge'),
    activeTagText: $('activeTagText'),
    clearActiveTag: $('clearActiveTag'),
    resultsCount: $('resultsCount'),
    resetFiltersBtn: $('resetFiltersBtn'),

    albumGrid: $('albumGrid'),
    emptyState: $('emptyState'),
    emptyResetBtn: $('emptyResetBtn'),
    pagination: $('pagination'),
    prevPageBtn: $('prevPageBtn'),
    nextPageBtn: $('nextPageBtn'),
    pageInfo: $('pageInfo'),
    footerUpdated: $('footerUpdated'),

    albumModal: $('albumModal'),
    closeAlbumModal: $('closeAlbumModal'),
    modalPrevBtn: $('modalPrevBtn'),
    modalNextBtn: $('modalNextBtn'),
    modalCover: $('modalCover'),
    modalCoverFallback: $('modalCoverFallback'),
    modalCoverFallbackText: $('modalCoverFallbackText'),
    modalLabelBadge: $('modalLabelBadge'),
    modalCatalogBadge: $('modalCatalogBadge'),
    modalSizeSummary: $('modalSizeSummary'),
    modalTagsWrap: $('modalTagsWrap'),
    modalTagsList: $('modalTagsList'),
    modalTitle: $('modalTitle'),
    modalArtist: $('modalArtist'),
    metaFormat: $('metaFormat'),
    metaQuality: $('metaQuality'),
    metaGenre: $('metaGenre'),
    metaYear: $('metaYear'),
    tracklistHeading: $('tracklistHeading'),
    editionTabs: $('editionTabs'),
    tracklistBox: $('tracklistBox'),
    btnMusicBrainz: $('btnMusicBrainz'),
    btnDiscogs: $('btnDiscogs'),
  };

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '—';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
    return `${mb.toFixed(1)} MB`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function closeThemeMenu() {
    els.themeDropdownMenu.classList.add('hidden');
    els.themeDropdownBtn.setAttribute('aria-expanded', 'false');
  }

  function applyTheme(theme) {
    const valid = THEME_META[theme] ? theme : 'hdtt';
    document.documentElement.setAttribute('data-theme', valid);
    localStorage.setItem('dsd_flac_collection_theme', valid);

    const meta = THEME_META[valid];
    els.themeTriggerIcon.textContent = meta.icon;
    els.themeTriggerLabel.textContent = meta.shortLabel;
    els.brandTitle.textContent = 'DSD / FLAC COLLECTION';
    document.title = 'DSD / FLAC COLLECTION';
    els.brandSub.textContent = meta.sub;

    document.querySelectorAll('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.setTheme === valid);
    });
  }

  function buildSearchIndex(albums) {
    for (const a of albums) {
      const trackNames = (a.editions || [])
        .flatMap((e) => (e.tracks || []).map((t) => t.name))
        .join(' ');
      a._search = [
        a.title,
        a.artist,
        a.label,
        a.catalogId || '',
        a.year || '',
        (a.genres || []).join(' '),
        (a.qualities || []).join(' '),
        (a.specialTags || []).join(' '),
        (a.artistTags || []).join(' '),
        trackNames,
      ]
        .join(' ')
        .toLowerCase();
    }
  }

  function populateFiltersAndStats() {
    const albums = state.catalog.albums || [];
    const labelsMap = new Map();
    const genresSet = new Set();
    const qualitiesSet = new Set();

    for (const a of albums) {
      if (a.label) labelsMap.set(a.label, (labelsMap.get(a.label) || 0) + 1);
      for (const g of a.genres || []) genresSet.add(g);
      for (const q of a.qualities || []) qualitiesSet.add(q);
    }

    els.statAlbums.textContent = albums.length.toLocaleString('en-US');
    els.statLabels.textContent = labelsMap.size.toLocaleString('en-US');
    els.statGenres.textContent = genresSet.size.toLocaleString('en-US');
    els.statFormats.textContent = qualitiesSet.size.toLocaleString('en-US');

    if (state.catalog.generatedAt) {
      els.footerUpdated.textContent = `Updated: ${state.catalog.generatedAt.slice(0, 10)}`;
    }

    const prevLabel = els.labelFilter.value;
    els.labelFilter.innerHTML = '<option value="">All Labels</option>';
    [...labelsMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .forEach(([name, count]) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = `${name} (${count})`;
        els.labelFilter.appendChild(opt);
      });
    els.labelFilter.value = prevLabel;

    const prevGenre = els.genreFilter.value;
    els.genreFilter.innerHTML = '<option value="">All Genres</option>';
    [...genresSet].sort().forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g;
      opt.textContent = g;
      els.genreFilter.appendChild(opt);
    });
    els.genreFilter.value = prevGenre;

    const prevQuality = els.qualityFilter.value;
    els.qualityFilter.innerHTML = '<option value="">All Qualities</option>';
    [...qualitiesSet]
      .sort((a, b) => (QUALITY_RANK[b] || 10) - (QUALITY_RANK[a] || 10))
      .forEach((q) => {
        const opt = document.createElement('option');
        opt.value = q;
        opt.textContent = q;
        els.qualityFilter.appendChild(opt);
      });
    els.qualityFilter.value = prevQuality;
  }

  function applyFilters(resetPage = true) {
    if (resetPage) state.page = 1;

    const q = state.search.trim().toLowerCase();

    let list = (state.catalog.albums || []).filter((a) => {
      if (state.label && a.label !== state.label) return false;
      if (state.genre && !(a.genres || []).includes(state.genre)) return false;
      if (state.quality && !(a.qualities || []).includes(state.quality)) return false;

      if (state.quick === 'MULTI') {
        if ((a.qualities || []).length < 2 && (a.editions || []).length < 2) return false;
      } else if (state.quick) {
        if (!(a.specialTags || []).includes(state.quick)) return false;
      }

      if (state.activeTag) {
        const tagLower = state.activeTag.toLowerCase();
        const inTags =
          (a.artistTags || []).some((t) => t.toLowerCase() === tagLower) ||
          (a.specialTags || []).some((t) => t.toLowerCase() === tagLower) ||
          (a.genres || []).some((t) => t.toLowerCase() === tagLower);
        if (!inTags) return false;
      }

      if (q && !(a._search || '').includes(q)) return false;
      return true;
    });

    switch (state.sort) {
      case 'quality':
        list.sort((a, b) => {
          const ra = QUALITY_RANK[a.primaryQuality] || 10;
          const rb = QUALITY_RANK[b.primaryQuality] || 10;
          if (rb !== ra) return rb - ra;
          return a.title.localeCompare(b.title);
        });
        break;
      case 'title_asc':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'artist_asc':
        list.sort((a, b) => a.artist.localeCompare(b.artist));
        break;
      case 'year_desc':
        list.sort((a, b) => (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0));
        break;
      case 'year_asc':
        list.sort((a, b) => (parseInt(a.year, 10) || 9999) - (parseInt(b.year, 10) || 9999));
        break;
      case 'tracks_desc':
        list.sort((a, b) => (b.trackCount || 0) - (a.trackCount || 0));
        break;
      case 'recent':
      default:
        list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.msgId || 0) - (a.msgId || 0));
        break;
    }

    state.filtered = list;
    renderGrid();
  }

  function renderGrid() {
    const total = state.filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    const hasFilters = Boolean(
      state.search || state.label || state.genre || state.quality || state.quick || state.activeTag
    );
    els.resetFiltersBtn.classList.toggle('hidden', !hasFilters);

    if (state.activeTag) {
      els.activeTagBadge.classList.remove('hidden');
      els.activeTagText.textContent = `#${state.activeTag}`;
    } else {
      els.activeTagBadge.classList.add('hidden');
    }

    els.resultsCount.textContent =
      total === (state.catalog.albums || []).length
        ? `${total.toLocaleString('en-US')} albums in collection`
        : `${total.toLocaleString('en-US')} of ${(state.catalog.albums || []).length.toLocaleString('en-US')} albums`;

    if (!total) {
      els.albumGrid.innerHTML = '';
      els.emptyState.classList.remove('hidden');
      els.pagination.classList.add('hidden');
      return;
    }

    els.emptyState.classList.add('hidden');
    const start = (state.page - 1) * PAGE_SIZE;
    const slice = state.filtered.slice(start, start + PAGE_SIZE);

    const frag = document.createDocumentFragment();
    slice.forEach((album, idx) => {
      const globalIndex = start + idx;
      const genreMain = (album.genres && album.genres[0]) || 'Other';
      const multiCount = (album.qualities || []).length;

      const card = document.createElement('article');
      card.className = 'album-card';
      card.tabIndex = 0;

      const coverHtml = album.cover
        ? `<img src="${escapeHtml(album.cover)}" alt="${escapeHtml(album.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.classList.remove('hidden');" />
           <div class="card-cover-fallback hidden"><div class="vinyl-disc"></div><span>${escapeHtml(album.label)}</span></div>`
        : `<div class="card-cover-fallback"><div class="vinyl-disc"></div><span>${escapeHtml(album.label)}</span></div>`;

      card.innerHTML = `
        <div class="card-cover-wrap">
          ${coverHtml}
          <div class="cover-top-badges">
            <span class="badge-label-float">${escapeHtml(album.label)}</span>
          </div>
          ${multiCount > 1 ? `<span class="badge-multi-float">${multiCount} FORMATS</span>` : ''}
        </div>
        <div class="card-body">
          <h3 class="card-title" title="${escapeHtml(album.title)}">${escapeHtml(album.title)}</h3>
          <p class="card-artist" title="${escapeHtml(album.artist)}">${escapeHtml(album.artist)}</p>
          <div class="card-badges">
            <span class="badge-pill badge-quality">${escapeHtml(album.primaryQuality || 'FLAC')}</span>
            <span class="badge-pill badge-genre">${escapeHtml(genreMain)}</span>
            ${album.year ? `<span class="badge-year">${escapeHtml(album.year)}</span>` : ''}
          </div>
        </div>
      `;

      card.addEventListener('click', () => openAlbumModal(globalIndex));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openAlbumModal(globalIndex);
        }
      });
      frag.appendChild(card);
    });

    els.albumGrid.innerHTML = '';
    els.albumGrid.appendChild(frag);

    if (totalPages > 1) {
      els.pagination.classList.remove('hidden');
      els.pageInfo.textContent = `Page ${state.page} of ${totalPages}`;
      els.prevPageBtn.disabled = state.page <= 1;
      els.nextPageBtn.disabled = state.page >= totalPages;
    } else {
      els.pagination.classList.add('hidden');
    }
  }

  function openAlbumModal(filteredIndex) {
    const album = state.filtered[filteredIndex];
    if (!album) return;
    state.currentModalIndex = filteredIndex;

    if (album.cover) {
      els.modalCover.src = album.cover;
      els.modalCover.alt = album.title;
      els.modalCover.classList.remove('hidden');
      els.modalCoverFallback.classList.add('hidden');
      els.modalCover.onerror = () => {
        els.modalCover.classList.add('hidden');
        els.modalCoverFallback.classList.remove('hidden');
      };
    } else {
      els.modalCover.classList.add('hidden');
      els.modalCoverFallback.classList.remove('hidden');
      els.modalCoverFallbackText.textContent = album.label || 'HI-RES';
    }

    els.modalLabelBadge.textContent = album.label || 'LABEL';
    if (album.catalogId) {
      els.modalCatalogBadge.textContent = `#${album.catalogId}`;
      els.modalCatalogBadge.classList.remove('hidden');
    } else {
      els.modalCatalogBadge.classList.add('hidden');
    }
    els.modalSizeSummary.textContent = `${album.trackCount || 0} files · ${formatBytes(album.totalSizeBytes)}`;

    const allClickTags = [
      ...(album.specialTags || []),
      ...(album.artistTags || []),
    ];
    if (allClickTags.length) {
      els.modalTagsWrap.classList.remove('hidden');
      els.modalTagsList.innerHTML = '';
      allClickTags.slice(0, 14).forEach((tag) => {
        const btn = document.createElement('button');
        btn.className = 'modal-tag-btn';
        btn.textContent = `#${tag}`;
        btn.addEventListener('click', () => {
          state.activeTag = tag;
          closeAlbumModal();
          applyFilters(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        els.modalTagsList.appendChild(btn);
      });
    } else {
      els.modalTagsWrap.classList.add('hidden');
    }

    els.modalTitle.textContent = album.title;
    els.modalArtist.textContent = album.artist;

    els.metaFormat.textContent = album.format || 'DSD';
    els.metaQuality.textContent = (album.qualities || []).join(' + ') || 'N/A';
    els.metaGenre.textContent = (album.genres || []).join(', ').toUpperCase() || 'OTHER';
    els.metaYear.textContent = album.year || 'N/A';

    renderModalTracklist(album, 0);

    const queryStr = encodeURIComponent(`${album.artist} ${album.title}`);
    els.btnMusicBrainz.href = `https://musicbrainz.org/search?query=${queryStr}&type=release`;
    els.btnDiscogs.href = `https://www.discogs.com/search/?q=${queryStr}&type=release`;

    els.modalPrevBtn.style.visibility = filteredIndex > 0 ? 'visible' : 'hidden';
    els.modalNextBtn.style.visibility = filteredIndex < state.filtered.length - 1 ? 'visible' : 'hidden';

    els.albumModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function renderModalTracklist(album, editionIndex) {
    const editions = album.editions || [];
    els.editionTabs.innerHTML = '';

    if (!editions.length) {
      els.tracklistHeading.textContent = 'TRACKLIST (0)';
      els.tracklistBox.innerHTML = '<div class="track-empty">No track files available.</div>';
      return;
    }

    const activeEd = editions[editionIndex] || editions[0];
    const tracks = activeEd.tracks || [];
    els.tracklistHeading.textContent = `TRACKLIST (${tracks.length})`;

    if (editions.length > 1) {
      editions.forEach((ed, idx) => {
        const tab = document.createElement('button');
        tab.className = `edition-tab ${idx === editionIndex ? 'active' : ''}`;
        tab.textContent = `${ed.name} (${ed.tracks.length})`;
        tab.addEventListener('click', () => renderModalTracklist(album, idx));
        els.editionTabs.appendChild(tab);
      });
    }

    els.tracklistBox.innerHTML = tracks
      .map(
        (t) => `
      <div class="track-row">
        <span class="track-name">${escapeHtml(t.name)}</span>
        <span class="track-size">${formatBytes(t.size)}</span>
      </div>`
      )
      .join('');
  }

  function closeAlbumModal() {
    els.albumModal.classList.add('hidden');
    document.body.style.overflow = '';
    state.currentModalIndex = -1;
  }

  function bindEvents() {
    els.themeDropdownBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = !els.themeDropdownMenu.classList.contains('hidden');
      els.themeDropdownMenu.classList.toggle('hidden', isOpen);
      els.themeDropdownBtn.setAttribute('aria-expanded', String(!isOpen));
    });

    document.querySelectorAll('.theme-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.setTheme);
        closeThemeMenu();
      });
    });

    document.addEventListener('click', (e) => {
      if (!els.themeDropdown.contains(e.target)) {
        closeThemeMenu();
      }
    });

    let searchTimer = null;
    els.searchInput.addEventListener('input', () => {
      state.search = els.searchInput.value;
      els.searchClear.classList.toggle('hidden', !state.search);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => applyFilters(true), 140);
    });

    els.searchClear.addEventListener('click', () => {
      els.searchInput.value = '';
      state.search = '';
      els.searchClear.classList.add('hidden');
      applyFilters(true);
    });

    els.labelFilter.addEventListener('change', () => {
      state.label = els.labelFilter.value;
      applyFilters(true);
    });
    els.genreFilter.addEventListener('change', () => {
      state.genre = els.genreFilter.value;
      applyFilters(true);
    });
    els.qualityFilter.addEventListener('change', () => {
      state.quality = els.qualityFilter.value;
      applyFilters(true);
    });
    els.sortFilter.addEventListener('change', () => {
      state.sort = els.sortFilter.value;
      applyFilters(true);
    });

    els.quickChips.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        els.quickChips.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.quick = chip.dataset.quick;
        applyFilters(true);
      });
    });

    els.clearActiveTag.addEventListener('click', () => {
      state.activeTag = '';
      applyFilters(true);
    });

    const resetAll = () => {
      state.search = '';
      state.label = '';
      state.genre = '';
      state.quality = '';
      state.quick = '';
      state.activeTag = '';
      els.searchInput.value = '';
      els.searchClear.classList.add('hidden');
      els.labelFilter.value = '';
      els.genreFilter.value = '';
      els.qualityFilter.value = '';
      els.quickChips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.quick === ''));
      applyFilters(true);
    };
    els.resetFiltersBtn.addEventListener('click', resetAll);
    els.emptyResetBtn.addEventListener('click', resetAll);

    els.prevPageBtn.addEventListener('click', () => {
      if (state.page > 1) {
        state.page--;
        renderGrid();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
    els.nextPageBtn.addEventListener('click', () => {
      state.page++;
      renderGrid();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    els.closeAlbumModal.addEventListener('click', closeAlbumModal);
    els.albumModal.addEventListener('click', (e) => {
      if (e.target === els.albumModal) closeAlbumModal();
    });
    els.modalPrevBtn.addEventListener('click', () => {
      if (state.currentModalIndex > 0) openAlbumModal(state.currentModalIndex - 1);
    });
    els.modalNextBtn.addEventListener('click', () => {
      if (state.currentModalIndex < state.filtered.length - 1) openAlbumModal(state.currentModalIndex + 1);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeThemeMenu();
        if (!els.albumModal.classList.contains('hidden')) closeAlbumModal();
      } else if (!els.albumModal.classList.contains('hidden')) {
        if (e.key === 'ArrowLeft' && state.currentModalIndex > 0) {
          openAlbumModal(state.currentModalIndex - 1);
        } else if (e.key === 'ArrowRight' && state.currentModalIndex < state.filtered.length - 1) {
          openAlbumModal(state.currentModalIndex + 1);
        }
      }
    });
  }

  async function init() {
    applyTheme(localStorage.getItem('dsd_flac_collection_theme') || 'hdtt');
    bindEvents();

    try {
      const resp = await fetch(`data/catalog.json?v=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      state.catalog = data;
      buildSearchIndex(state.catalog.albums || []);
      populateFiltersAndStats();
      applyFilters(true);
    } catch (err) {
      els.resultsCount.textContent = 'Unable to load collection.';
      console.error('Failed to load catalog:', err);
    }
  }

  init();
})();
