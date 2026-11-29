let editingView=false;let dashboard=false;let savedSnapshot=null;let savedMessage='';const oldRender=render;const oldBind=bind;const oldNav=nav;const oldGo=go;const oldNext=$('#next').onclick;const oldBack=$('#back').onclick;
function snapshot(){return JSON.stringify(state)}
function changed(){return savedSnapshot!==null&&snapshot()!==savedSnapshot}
function differences(){if(savedSnapshot===null)return [];let saved=JSON.parse(savedSnapshot);return [['앨범 정보',state.title!==saved.title||state.note!==saved.note],['사진',JSON.stringify(state.photos)!==JSON.stringify(saved.photos)],['음악',JSON.stringify(state.tracks)!==JSON.stringify(saved.tracks)],['디자인',state.category!==saved.category||state.theme!==saved.theme]].filter(x=>x[1]).map(x=>x[0])}
function leave(){return !changed()||confirm('저장하지 않은 수정 내용이 있습니다. 이 화면을 나가시겠습니까?')}
window.addEventListener('beforeunload',e=>{if(changed()){e.preventDefault();e.returnValue=''}});
function showDashboard(){manager=false;editingView=true;dashboard=true;render();$('#scroll').scrollTop=0}
function editDashboard(){
  const diff=differences();
  const image=state.photos[0]?.src||root+img[state.category];
  const sections=[
    ['앨범 정보 수정','앨범 정보'],
    ['사진 수정','사진'],
    ['음악 수정','음악'],
    ['디자인 변경','디자인'],
    ['감상 화면 미리보기']
  ];
  return `<div class="edit-dashboard">
    <h1>앨범 <em>수정하기.</em></h1>
    <div class="edit-cover">
      <img src="${esc(image)}" alt="대표 사진" width="60" height="60">
      <div class="edit-summary">
        <h2>${esc(state.title||'나의 앨범')}</h2>
        <p>사진 ${state.photos.length}장 · 음악 ${state.tracks.length}곡</p>
        <p>${esc(cats[state.category])} · ${state.private?'개인용':'공유용'}</p>
      </div>
    </div>
    <nav class="edit-list" aria-label="앨범 수정 메뉴">
      ${sections.map(([label,section],i)=>`<button type="button" data-edit-section="${i}">
        <span class="edit-label">${label}</span>
        ${diff.includes(section)?'<small class="edit-changed">변경됨</small>':''}
        <span class="edit-arrow" aria-hidden="true">›</span>
      </button>`).join('')}
    </nav>
  </div>`;
}
nav=function(){
  const home=editingView&&dashboard;
  const status=$('#edit-home-status');
  $('#scroll').classList.toggle('edit-home',home);
  status.hidden=!home;

  if(!editingView){
    document.querySelector('footer').classList.remove('edit-footer');
    $('#steps').classList.remove('hidden');
    oldNav();
    return;
  }

  const dirty=changed();
  if(home){
    const message=dirty?'저장하지 않은 변경 사항이 있습니다.':savedMessage||'저장됨';
    if(status.textContent!==message)status.textContent=message;
  }else{
    $('#eyebrow').textContent='EDIT / '+['앨범 정보','사진','음악','디자인','미리보기'][step];
    $('#counter').textContent=dirty?'저장 전':'저장됨';
  }
  $('#steps').classList.add('hidden');
  document.querySelector('footer').classList.add('edit-footer');
  $('#back').disabled=false;
  $('#back').textContent=home?'목록':'수정 홈';
  $('#next').textContent='수정 내용 저장';
};
render=function(){if(!editingView){oldRender();return}nav();sc.className='screen-in';sc.innerHTML=dashboard?editDashboard():[info,photos,music,design,finish][step]();if(dashboard){sc.querySelectorAll('[data-edit-section]').forEach(b=>b.onclick=()=>{dashboard=false;step=+b.dataset.editSection;render();$('#scroll').scrollTop=0})}else{oldBind();if(step===0){sc.querySelector('h1').innerHTML='앨범 <u>정보 수정</u>';sc.querySelector('.desc').textContent='앨범 제목과 소개를 수정하세요.';sc.querySelector('.hero')?.remove()}if(step===4){sc.querySelector('h1').innerHTML='감상 화면 <u>미리보기</u>';sc.querySelector('.desc').textContent='수정한 앨범의 감상 화면입니다.'}}sc.onanimationend=()=>sc.classList.remove('screen-in')};
sc.addEventListener('input',()=>{if(editingView){requestAnimationFrame(nav)}},true);sc.addEventListener('change',()=>{if(editingView){requestAnimationFrame(nav)}},true);
sc.addEventListener('click',e=>{let edit=e.target.closest('[data-edit]');if(!manager||!edit)return;e.stopImmediatePropagation();let album=albums.find(a=>String(a.id)===edit.dataset.edit);if(!album)return;state=structuredClone(album);savedSnapshot=snapshot();savedMessage='';showDashboard()},true);
$('#manage').onclick=()=>{if(editingView&&!leave())return;editingView=false;dashboard=false;savedSnapshot=null;manager=true;render()};
$('#back').onclick=()=>{if(!editingView){oldBack();return}if(!dashboard){showDashboard();return}if(!leave())return;editingView=false;dashboard=false;savedSnapshot=null;manager=true;render()};
$('#next').onclick=()=>{if(!editingView){oldNext();return}if(!state.title.trim()){alert('앨범 제목을 입력해 주세요.');return}if(!state.photos.some(p=>p.user)&&!state.tracks.some(t=>t.user)){alert('사진 또는 음악을 하나 이상 추가해 주세요.');return}if(state.theme!==0){alert('완성된 테마를 선택해 주세요.');return}let current=albums.find(a=>a.id===state.id);if(!current){alert('원본 앨범을 찾을 수 없습니다.');return}let updated={...current,...structuredClone(state),id:current.id,private:current.private};let next=albums.map(a=>a.id===current.id?updated:a);try{localStorage.setItem(albumsKey,JSON.stringify(next));albums=next;state=structuredClone(updated);savedSnapshot=snapshot();savedMessage='수정 내용을 저장했습니다.';showDashboard()}catch(e){alert('저장 공간이 부족합니다. 파일 크기를 줄여 주세요.')}};
