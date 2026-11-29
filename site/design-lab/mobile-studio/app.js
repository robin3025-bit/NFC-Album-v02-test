const $ = selector => document.querySelector(selector);
const names = ['정보', '사진', '음악', '디자인', '완성'];
const cats = ['레트로·아날로그', '감성·서정', '자연·힐링', '미래·SF', '사랑·로맨틱', '모던·미니멀', '클래식·명품', '예술·판타지', '여행·추억', '계절·이벤트'];
const img = ['retro.webp', 'sentimental.webp', 'nature.webp', 'future.webp', 'romance.webp', 'minimal.webp', 'classic.svg', 'art.svg', 'travel.svg', 'season.svg'];
const root = '../../backgrounds/';
const themeCount = 10;
const albumsKey = 'mobile-studio-experiment';
const sc = $('#screen');
const screenStart = ['CREATE YOUR STORY', 'MEMORIES IN PICTURES', 'THE SOUND OF YOUR STORY', 'MAKE IT YOURS', 'READY TO SHARE'];

function emptyAlbum() {
  return { title: '', note: '', photos: [], tracks: [], category: 2, theme: 0, private: false, id: null, playerType: 'standard' };
}

let albums = JSON.parse(localStorage.getItem(albumsKey) || '[]');
let state = emptyAlbum();
let step = 0;
let visited = new Set([0]);
let manager = false;
let creationBeforeEdit;
let draftId = crypto.randomUUID();
let draftTouched = false;
let draftReady = false;
let offeredDraft;
let draftTimer;
let draftFailed = false;

const esc = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

const concept = new URLSearchParams(location.search).get('design');
$('#concept').value = ['a', 'b', 'c'].includes(concept) ? concept : 'a';
function applyConcept() {
  const design = $('#concept').value;
  $('.app').className = 'app ' + design;
  const url = new URL(location);
  url.searchParams.set('design', design);
  history.replaceState(null, '', url);
}
$('#concept').onchange = applyConcept;
applyConcept();

function creationContext() {
  return creationBeforeEdit || { state, step, visited };
}

function keepCreationForEdit() {
  flushDraft();
  creationBeforeEdit = creationContext();
  resetMediaTools();
}

function returnToCreation() {
  if (!creationBeforeEdit) return;
  ({ state, step, visited } = creationBeforeEdit);
  creationBeforeEdit = undefined;
  resetMediaTools();
}

function draftError() {
  draftFailed = true;
  updateDraftControls();
}

function flushDraft() {
  clearTimeout(draftTimer);
  const current = creationContext();
  if (!draftReady || offeredDraft || !draftTouched || current.state.id) return;
  const { photos, tracks } = current.state;
  writeDraft({
    id: draftId,
    state: { ...current.state, photos: photos.filter(item => item.src), tracks: tracks.filter(item => item.src) },
    step: current.step,
    visited: [...current.visited]
  }).then(() => {
    if (draftFailed) {
      draftFailed = false;
      updateDraftControls();
    }
  }).catch(draftError);
}

function queueDraft(delay = 0) {
  if (creationBeforeEdit || state.id) return;
  draftTouched = true;
  if (delay) {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(flushDraft, delay);
  } else {
    flushDraft();
  }
}

async function initializeDraft() {
  try {
    await openDraftStorage();
    const saved = await readDraft();
    if (saved?.id && saved.state && !saved.state.id && Number.isInteger(saved.step) && saved.step >= 0 && saved.step < names.length) {
      offeredDraft = saved;
      if (!manager && !creationBeforeEdit) {
        step = 0;
        render();
      }
    }
    draftReady = true;
    if (!offeredDraft) flushDraft();
  } catch {
    draftError();
  }
}

function forgetDraft(id) {
  if (draftReady) deleteDraft(id).catch(draftError);
}

function startFresh() {
  if ((offeredDraft || draftTouched) && !confirm('임시저장한 앨범을 삭제하고 새로 만들까요?')) return;
  clearTimeout(draftTimer);
  if (offeredDraft || draftTouched) forgetDraft(offeredDraft?.id || draftId);
  offeredDraft = undefined;
  draftTouched = false;
  draftId = crypto.randomUUID();
  state = emptyAlbum();
  visited = new Set([0]);
  resetMediaTools();
  go(0, false);
}

$('#resume-draft').onclick = () => {
  if (!offeredDraft) return;
  const saved = offeredDraft;
  offeredDraft = undefined;
  draftId = saved.id;
  draftTouched = true;
  state = saved.state;
  visited = new Set(saved.visited || [0]);
  resetMediaTools();
  go(saved.step, false);
};
$('#discard-draft').onclick = startFresh;
window.addEventListener('pagehide', flushDraft);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushDraft(); });

function updateDraftControls() {
  const offer = !creationBeforeEdit && !manager && Boolean(offeredDraft);
  $('#draft-choice').hidden = !offer;
  $('#draft-status').hidden = Boolean(creationBeforeEdit || manager || offer || !draftFailed);
  sc.inert = offer;
  $('.actions').inert = offer;
  $('#steps').inert = offer;
}

function updateAlbumMenu() {
  $('#album-count').textContent = albums.length;
  $('#manage').setAttribute('aria-label', `내 앨범 ${albums.length}개`);
}

function go(target, remember = true) {
  manager = false;
  step = target;
  visited.add(target);
  render();
  $('#scroll').scrollTop = 0;
  if (remember) queueDraft();
}

function nav() {
  updateAlbumMenu();
  updateDraftControls();
  $('#counter').textContent = manager ? 'LIBRARY' : `${String(step + 1).padStart(2, '0')} / 05`;
  $('#eyebrow').textContent = manager ? 'YOUR COLLECTION' : screenStart[step];
  $('#steps').innerHTML = names.map((name, index) => `<button type="button" data-step="${index}" class="${!manager && index === step ? 'current' : ''} ${visited.has(index) && index !== step ? 'done' : ''}" aria-label="${name} 단계">${name}</button>`).join('');
  $('#steps').querySelectorAll('button').forEach(button => button.onclick = () => go(+button.dataset.step));
  $('#back').disabled = step === 0 && !manager;
  $('#next').textContent = step === 4 ? (state.id ? '수정 내용 저장' : '앨범 만들기') : '다음';
  $('#back').textContent = manager ? '제작으로' : '이전';
}

function render() {
  nav();
  sc.className = 'screen-in';
  sc.innerHTML = manager ? managerView() : [info, photos, music, design, finish][step]();
  bind();
  sc.onanimationend = () => sc.classList.remove('screen-in');
}

function info() {
  return `<h1>당신의 순간을<br><em>하나의 앨범으로.</em></h1>
    <p class="desc">사진과 음악을 담아, 오래 간직하고 싶은 이야기를 만들어 보세요.</p>
    <div class="hero" aria-hidden="true"></div>
    <label class="label" for="title">앨범 제목</label>
    <input id="title" type="text" maxlength="120" value="${esc(state.title)}" placeholder="앨범에 이름을 붙여주세요">
    <label class="label" for="note">짧은 소개 <span class="hint">선택</span></label>
    <input id="note" type="text" maxlength="150" value="${esc(state.note)}" placeholder="이 앨범을 소개해 주세요">`;
}

function albumPreview() {
  const themeImage = root + img[state.category];
  const themeName = state.theme === 0 ? cats[state.category] : `시안 ${state.theme + 1} · 준비 중`;
  return `<div class="phone ${state.theme ? 'theme-pending' : ''}" style="--preview-theme: url('${themeImage}')">
    <img src="${esc(state.photos.find(photo => photo.src)?.src || themeImage)}" alt="대표 사진">
    <h3>${esc(state.title || '나의 음악 앨범')}</h3>
    <p>${esc(state.tracks[0]?.name || '음악 없음')}</p>
    <div class="mini-controls" aria-hidden="true">‹ &nbsp; ▶ &nbsp; ›</div>
    <p class="preview-order">${state.tracks.map(track => esc(track.name)).join(' · ') || '당신의 이야기가 시작됩니다'}</p>
    <p class="preview-theme-name">${esc(themeName)}</p>
  </div>`;
}

function themePicker() {
  const current = state.theme;
  const next = (current + 1) % themeCount;
  const card = (index, peek = false) => `<${peek ? 'button type="button" data-theme-next aria-label="다음 시안 보기"' : 'div'} class="theme-card ${index ? 'theme-placeholder' : ''}">
    <img src="${root + img[state.category]}" alt="" draggable="false">
    <span>${index ? `시안 ${index + 1} · 준비 중` : esc(cats[state.category])}</span>
  </${peek ? 'button' : 'div'}>`;
  return `<div class="theme-carousel" id="swipe">${card(current)}${card(next, true)}</div>
    <div class="theme-controls">
      <button type="button" id="prevTheme" aria-label="이전 시안">‹</button>
      <div class="theme-current" aria-live="polite"><strong>${current + 1} / ${themeCount}</strong>
        <span>${current === 0 ? `${esc(cats[state.category])} · 적용 중` : `시안 ${current + 1} · 준비 중`}</span>
      </div>
      <button type="button" id="nextTheme" aria-label="다음 시안">›</button>
    </div>
    <div class="theme-dots" aria-label="시안 바로 이동">${Array.from({ length: themeCount }, (_, index) => `
      <button type="button" data-theme-index="${index}" aria-label="시안 ${index + 1}" ${index === current ? 'aria-current="true"' : ''}></button>`).join('')}
    </div>
    ${current ? `<p class="hint theme-unavailable">적용된 디자인은 <strong>${esc(cats[state.category])}</strong>입니다. 준비 중인 시안은 저장할 수 없습니다.</p>` : ''}`;
}

function design() {
  return `<div class="design-screen">
    <h1>앨범 <em>디자인</em></h1>
    <section aria-labelledby="category-label">
      <label class="label" id="category-label" for="category">테마 카테고리</label>
      <select class="field" id="category">${cats.map((category, index) => `<option value="${index}" ${state.category === index ? 'selected' : ''}>${esc(category)}</option>`).join('')}</select>
    </section>
    <section aria-labelledby="theme-heading">
      <h2 id="theme-heading">세부 디자인 <small>${themeCount}개</small></h2>
      <div id="theme-picker">${themePicker()}</div>
    </section>
    <section aria-labelledby="preview-heading">
      <h2 id="preview-heading">감상 화면 미리보기</h2>
      <div id="design-preview">${albumPreview()}</div>
    </section>
  </div>`;
}

function bindDesign() {
  const picker = $('#theme-picker');
  const update = (index, focusSelector) => {
    state.theme = (index + themeCount) % themeCount;
    picker.innerHTML = themePicker();
    $('#design-preview').innerHTML = albumPreview();
    if (focusSelector) picker.querySelector(focusSelector)?.focus({ preventScroll: true });
    queueDraft();
  };
  $('#category').onchange = event => {
    state.category = +event.target.value;
    state.playerType = ['lp', 'standard', 'frame', 'hologram'][state.category] || 'standard';
    update(0);
  };
  picker.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.matches('[data-theme-index]')) {
      update(+button.dataset.themeIndex, `[data-theme-index="${button.dataset.themeIndex}"]`);
    } else {
      update(state.theme + (button.id === 'prevTheme' ? -1 : 1), button.id ? '#' + button.id : '[data-theme-next]');
    }
  };
  let start;
  picker.addEventListener('touchstart', event => {
    if (!event.target.closest('#swipe')) return;
    const touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  picker.addEventListener('touchcancel', () => { start = undefined; });
  picker.addEventListener('touchend', event => {
    if (!start) return;
    const touch = event.changedTouches[0];
    const x = touch.clientX - start.x;
    const y = touch.clientY - start.y;
    start = undefined;
    if (Math.abs(x) < 35 || Math.abs(x) <= Math.abs(y)) return;
    event.preventDefault();
    update(state.theme + (x < 0 ? 1 : -1));
  }, { passive: false });
}

function finish() {
  return `<h1>당신의 앨범이<br><em>완성되어 가요.</em></h1>
    <p class="desc">마지막으로 감상 화면과 공개 설정을 확인해 주세요.</p>
    ${albumPreview()}
    <div class="share">
      <label><input type="checkbox" id="private" ${state.private ? 'checked' : ''} ${state.id ? 'disabled' : ''}> 나만 감상하는 개인용 앨범으로 만들기</label>
      <p>${state.id ? '기존 공개 설정을 유지합니다.' : state.private ? '개인용 테스트 앨범으로 저장합니다.' : '기본은 공유용·읽기 전용입니다. 링크 또는 NFC를 가진 사람이 감상할 수 있습니다.'}</p>
    </div>
    <p class="notice">디자인 실험입니다. 저장은 현재 브라우저에만 적용됩니다.</p>
    <p class="error" id="error" role="alert"></p>`;
}

function managerView() {
  return `<h1>내 앨범 <em>모음.</em></h1><p class="desc">이 브라우저에 저장한 테스트 앨범입니다.</p>
    ${albums.length ? albums.map(album => `<div class="manager-item">
      <div><strong>${esc(album.title)}</strong><div class="hint">사진 ${album.photos.length}장 · 음악 ${album.tracks.length}곡 · ${album.private ? '개인용' : '공유용'}</div></div>
      <button type="button" data-edit="${esc(album.id)}">수정하기</button>
    </div>`).join('') : '<p class="hint">저장된 앨범이 없습니다.</p>'}
    <button id="new" class="upload" type="button" style="width:100%">＋ 새 앨범 만들기</button>`;
}

function bind() {
  if (manager) {
    $('#new').onclick = startFresh;
    return;
  }
  if (step === 0) {
    $('#title').oninput = event => { state.title = event.target.value; queueDraft(150); };
    $('#note').oninput = event => { state.note = event.target.value; queueDraft(150); };
    $('#title').onblur = $('#note').onblur = flushDraft;
  }
  if (step === 1) bindMedia('photo');
  if (step === 2) bindMedia('track');
  if (step === 3) bindDesign();
  if (step === 4) {
    $('#private').onchange = event => {
      state.private = event.target.checked;
      queueDraft();
      render();
    };
  }
}

function pendingMedia() {
  return [...state.photos, ...state.tracks].some(item => !item.src);
}

function albumValidation() {
  if (!state.title.trim()) return '앨범 제목을 입력해 주세요.';
  if (pendingMedia()) return '파일을 읽고 있습니다. 잠시 후 다시 저장해 주세요.';
  if (!state.photos.some(photo => photo.user) && !state.tracks.some(track => track.user)) return '사진 또는 음악을 하나 이상 추가해 주세요.';
  if (state.theme !== 0) return '완성된 테마를 선택해 주세요.';
  return '';
}

$('#back').onclick = () => manager ? go(step, false) : go(Math.max(0, step - 1));
$('#next').onclick = () => {
  if (manager) return go(step, false);
  if (step < 4) return go(step + 1);
  const error = $('#error');
  const validation = albumValidation();
  error.style.color = '';
  if (validation) {
    error.textContent = validation;
    return;
  }
  if (!state.id && !state.private && !confirm('링크 또는 NFC를 가진 사람이 읽기 전용으로 감상할 수 있습니다. 공유용 앨범을 만들까요?')) return;
  const next = structuredClone(state);
  next.id = state.id || Date.now();
  const list = [next, ...albums.filter(album => album.id !== next.id)];
  try {
    localStorage.setItem(albumsKey, JSON.stringify(list));
  } catch {
    error.textContent = '저장 공간이 부족합니다. 파일 크기를 줄여 주세요.';
    return;
  }
  albums = list;
  state.id = next.id;
  clearTimeout(draftTimer);
  if (draftTouched) forgetDraft(draftId);
  draftTouched = false;
  error.style.color = 'var(--accent)';
  error.textContent = '테스트 앨범을 이 브라우저에 저장했습니다.';
  nav();
};
