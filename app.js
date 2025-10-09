const $ = s => document.querySelector(s);
const status = msg => $("#status").textContent = msg;

// Tabs
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    tab.classList.add('active');
    const tabId = tab.getAttribute('data-tab');
    $(`#${tabId}-tab`).classList.add('active');
  });
});

// Theme & fonts
const rvRoot = $("#rvThemeRoot");
const rv = $("#readerView");
$("#hlTheme").addEventListener('change', ()=> rvRoot.className='rv-wrap theme-'+$("#hlTheme").value);
$("#fontFamily").addEventListener('change', ()=> rvRoot.style.setProperty('--reader-font', $("#fontFamily").value));
$("#fontSize").addEventListener('input', ()=> rvRoot.style.setProperty('--reader-size', $("#fontSize").value+'px'));
function esc(s){ return (s||'').replace(/[&<>\"']/g, m=>({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[m])); }
let currentChunkText='';
function renderHighlight(pos){
  const t=currentChunkText||''; const clamp=Math.max(0,Math.min(pos||0,t.length));
  const isSep=c=>/[\s.,;:!?()\[\]"'«»]/.test(c||'');
  let a=clamp,b=clamp; while(a>0 && !isSep(t[a-1])) a--; while(b<t.length && !isSep(t[b])) b++;
  const past=t.slice(0,a), active=t.slice(a,b)||t.slice(clamp,clamp+1), future=t.slice(b);
  rv.innerHTML=`<span class="past">${esc(past)}</span><span class="active">${esc(active)}</span><span class="future">${esc(future)}</span>`;
  const activeEl=rv.querySelector('.active'); if(activeEl) activeEl.scrollIntoView({block:'nearest', inline:'nearest'});
}

// Helpers for DOCX punctuation fix
function normalizeDocxPunctuation(text){
  text = (text||'').replace(/\u00A0/g,' ');
  text = text.replace(/\s+([!?;:…])/g, '$1');
  text = text.replace(/\s+(?=\.)(?<!\d)\./g, '.');
  text = text.replace(/\s+(?=,)(?<!\d),/g, ',');
  text = text.replace(/([!?;:…])(?=\S)/g, '$1 ');
  text = text.replace(/(?<!\d)(\.)(?=[^\s\d])/g, '$1 ');
  text = text.replace(/(?<!\d)(,)(?=[^\s\d])/g, '$1 ');
  text = text.replace(/[ \t]{2,}/g,' ');
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

// File loader (.txt/.md/.rtf/.pdf/.docx)
$("#fileInput").addEventListener('change', async (ev)=>{
  const f=ev.target.files?.[0]; if(!f) return;
  const name=(f.name||'').toLowerCase();
  try{
    if(f.type==='application/pdf' || name.endsWith('.pdf')){
      status('🔎 Extraindo texto do PDF…'); const text=await extractTextFromPDF(f); $("#textInput").value=text||''; status('📄 Carregado (PDF): '+f.name);
    } else if(name.endsWith('.docx')){
      status('🔎 Extraindo texto do DOCX…');
      const buf = await f.arrayBuffer();
      const res = await mammoth.extractRawText({arrayBuffer: buf});
      let text = (res && res.value) ? res.value : '';
      if($("#fixDocx").checked){ text = normalizeDocxPunctuation(text); }
      $("#textInput").value = text;
      status('📄 Carregado (DOCX): '+f.name);
    } else {
      const r=new FileReader(); r.onload=()=>{ $("#textInput").value=String(r.result||''); status('📄 Carregado: '+f.name); };
      r.onerror=()=> status('❌ Erro ao ler arquivo.'); r.readAsText(f,'utf-8');
    }
  } catch(e){
    console.error(e); status('❌ Erro ao processar arquivo.');
  }
});
$("#btnClear").addEventListener('click', ()=>{ $("#textInput").value=''; status('Pronto.'); });

// pdf.js extraction
async function ensurePdfWorker(){
  if(!window.pdfjsLib) throw new Error('pdf.js não carregado.');
  if(window._pdfWorkerReady) return;
  const url="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const resp=await fetch(url); if(!resp.ok) throw new Error('Worker do pdf.js não baixou.');
  const code=await resp.text(); const blobURL=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  pdfjsLib.GlobalWorkerOptions.workerSrc=blobURL; window._pdfWorkerReady=true;
}
async function extractTextFromPDF(file){
  await ensurePdfWorker();
  const buf=await file.arrayBuffer();
  const pdf=await pdfjsLib.getDocument({data:buf}).promise;
  let full='';
  for(let p=1;p<=pdf.numPages;p++){ const page=await pdf.getPage(p); const content=await page.getTextContent(); const s=content.items.map(it=>it.str).join(' '); full+=s+'\n\n'; }
  return full.trim();
}

// Voices + Favorites
let VOICES=[];
let IMPORTED_VOICES = [];
const Fav={ key:'tts_fav_voices', list(){ try{return JSON.parse(localStorage.getItem(this.key)||'[]')}catch{return[]} }, save(a){ localStorage.setItem(this.key, JSON.stringify(Array.from(new Set(a)))) }, toggle(n){ const a=this.list(); const i=a.indexOf(n); if(i>=0)a.splice(i,1); else a.push(n); this.save(a); renderVoices($("#voiceSearch").value); }, has(n){ return this.list().includes(n) } };

// Inicialização do sistema de armazenamento de vozes
let voiceStorage = new VoiceStorage();
let voiceSynthesizer = new VoiceSynthesizer(voiceStorage);

// Preenche a UI (apenas para vozes multilíngues) quando o IndexedDB estiver pronto
voiceStorage.ready.then(()=>{
  try{ renderImportedVoices(); }catch(e){ console.warn('renderImportedVoices inicial falhou', e); }
});

const ImportedVoices = {
  async list() {
    try {
      return await voiceStorage.getAllVoices();
    } catch {
      return [];
    }
  },
  async add(voice) {
    try {
      await voiceStorage.addVoice(voice);
      renderImportedVoices();
    } catch (error) {
      console.error("Erro ao adicionar voz:", error);
    }
  },
  async remove(id) {
    try {
      await voiceStorage.deleteVoice(id);
      renderImportedVoices();
    } catch (error) {
      console.error("Erro ao remover voz:", error);
    }
  }
};

function renderVoices(filter = '') {
  const sel = $("#voiceSelect");
  sel.innerHTML = '';
  const q = (filter || '').toLowerCase();

  if (!VOICES || VOICES.length === 0) {
    $("#voicesCount").textContent = 'Vozes: 0';
    return;
  }

  const filtered = VOICES.filter(v => {
    const label = `${v.name} ${v.lang}`.toLowerCase();
    return !q || label.includes(q);
  });

  const isGoogle = v => /google/i.test(v.name);
  const isPt = v => (v.lang || '').toLowerCase().startsWith('pt');

  const googleVoices = filtered.filter(v => isGoogle(v)).sort((a, b) => a.name.localeCompare(b.name));
  const ptVoices = filtered.filter(v => isPt(v) && !isGoogle(v)).sort((a, b) => a.name.localeCompare(b.name));
  const otherVoices = filtered.filter(v => !isPt(v) && !isGoogle(v)).sort((a, b) => a.name.localeCompare(b.name));

  function addGroup(label, arr) {
    if (!arr.length) return;
    const og = document.createElement('optgroup');
    og.label = label;
    arr.forEach(v => {
      const o = document.createElement('option');
      o.value = v.name;
      o.textContent = `${v.name} — ${v.lang}`;
      og.appendChild(o);
    });
    sel.appendChild(og);
  }

  addGroup('⭐ Google', googleVoices);
  addGroup('Português (Brasil/Portugal)', ptVoices);
  addGroup('Outras línguas', otherVoices);

  if (!sel.value) {
    const priorityVoice = googleVoices.find(isPt) || googleVoices[0] || ptVoices[0] || otherVoices[0];
    if (priorityVoice) {
      sel.value = priorityVoice.name;
    }
  }

  $("#voicesCount").textContent = `Vozes: ${filtered.length}`;
}

async function renderImportedVoices() {
  const multilingualList = $("#multilingualVoicesList");
  multilingualList.innerHTML = '';

  const voices = await ImportedVoices.list();
  if (voices.length === 0) {
    multilingualList.innerHTML = '<p class="small">Nenhuma voz multilíngue encontrada.</p>';
    return;
  }

  const multilingualVoices = voices.filter(voice => voice.type === 'multilingual');

  if (multilingualVoices.length === 0) {
    multilingualList.innerHTML = '<p class="small">Nenhuma voz multilíngue encontrada.</p>';
    return;
  }

  multilingualVoices.forEach(voice => {
    const item = document.createElement('div');
    item.className = 'voice-item';
    item.innerHTML = `
      <div class="voice-item-name">${voice.name} ${voice.lang ? `— ${voice.lang}` : ''}</div>
      <div class="voice-item-actions">
        <button class="use-btn" data-id="${voice.id}">Usar</button>
        <button class="test-btn" data-id="${voice.id}">Testar</button>
      </div>
    `;
    multilingualList.appendChild(item);
  });

  // Add event listeners
  document.querySelectorAll('.use-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      useImportedVoice(id);
    });
  });

  document.querySelectorAll('.test-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      testImportedVoice(id);
    });
  });
}

function testVoice(voiceName) {
  const voice = VOICES.find(v => v.name === voiceName);
  if (!voice) return;

  const u = new SpeechSynthesisUtterance("Teste de voz");
  u.voice = voice;
  u.lang = voice.lang || 'pt-BR';
  u.rate = parseFloat($("#rate").value);
  u.pitch = parseFloat($("#pitch").value);
  speechSynthesis.speak(u);
}

// Função para testar vozes importadas/multilíngues
async function testImportedVoice(id) {
  try {
    const voice = await voiceStorage.getVoice(id);
    if (!voice) {
      status('❌ Voz não encontrada.');
      return;
    }

    status(`⏳ Testando voz "${voice.name}"...`);
    await voiceSynthesizer.loadVoice(voice);
    await voiceSynthesizer.speak("Teste de voz multilíngue");
    status(`✅ Teste de voz "${voice.name}" concluído.`);
  } catch (error) {
    console.error("Erro ao testar voz:", error);
    status('❌ Erro ao testar voz.');
  }
}

async function useImportedVoice(id) {
  try {
    const voice = await voiceStorage.getVoice(id);
    if (!voice) {
      const defaultVoices = await voiceStorage.getAllVoices();
      if (defaultVoices.length > 0) {
        const defaultVoice = defaultVoices[0];
        status(`⚠️ Voz específica não encontrada. Usando voz alternativa: ${defaultVoice.name}`);
        await voiceSynthesizer.loadVoice(defaultVoice);
        RS.usingImportedVoice = true;
        RS.importedVoiceId = defaultVoice.id;
        $("#voiceSelect").disabled = true;
        $("#voiceSelect").title = `Usando voz importada: ${defaultVoice.name}`;
        return;
      } else {
        status('❌ Voz não encontrada e nenhuma alternativa disponível.');
        return;
      }
    }

    status(`⏳ Carregando voz "${voice.name}"...`);
    await voiceSynthesizer.loadVoice(voice);
    status(`✅ Voz "${voice.name}" carregada com sucesso!`);

    $("#voiceSelect").disabled = true;
    $("#voiceSelect").title = `Usando voz importada: ${voice.name}`;

    if(!$('#btnResetVoice')) {
        const resetBtn = document.createElement('button');
        resetBtn.id = 'btnResetVoice';
        resetBtn.textContent = 'Voltar às vozes do sistema';
        resetBtn.addEventListener('click', () => {
          RS.usingImportedVoice = false;
          RS.importedVoiceId = null;
          $("#voiceSelect").disabled = false;
          $("#voiceSelect").title = '';
          status('Voltando para vozes do sistema');
          resetBtn.remove();
        });
        $("#voiceSelect").parentNode.appendChild(resetBtn);
    }

    RS.usingImportedVoice = true;
    RS.importedVoiceId = id;
  } catch (error) {
    console.error("Erro ao usar voz importada:", error);
    status('❌ Erro ao carregar voz.');
  }
}

function populateNativeVoices() {
  const voices = speechSynthesis.getVoices();
  if (!voices || voices.length === 0) {
    if (VOICES.length === 0) status('⚠️ Nenhuma voz do sistema encontrada.');
    return;
  }
  VOICES = voices;
  renderVoices($("#voiceSearch").value);
  if (VOICES.length > 0) {
     status('Pronto.');
  }
}

function voicesReady(maxMs=3000) {
  return new Promise(res => {
    if (speechSynthesis.getVoices().length > 0) {
      populateNativeVoices();
      return res();
    }
    speechSynthesis.onvoiceschanged = () => {
      populateNativeVoices();
      res();
    };
    setTimeout(() => { // Fallback
        populateNativeVoices();
        res();
    }, maxMs);
  });
}

async function primeVoices() {
    if (speechSynthesis.getVoices().length > 0) return;
    const dummy = new SpeechSynthesisUtterance(' ');
    dummy.volume = 0;
    dummy.rate = 0.1;
    await new Promise(resolve => {
        dummy.onend = () => setTimeout(resolve, 200);
        speechSynthesis.speak(dummy);
    });
    await voicesReady(2000);
}


// Bootstrap
if ('speechSynthesis' in window) {
    (async () => {
        await voicesReady();
        if (VOICES.length === 0) {
            await primeVoices();
        }
    })();
} else {
  alert("Este navegador não suporta Speech Synthesis.");
}

// One-time bootstrap on first touch/click (iOS/Safari)
let _boot = false;
function bootstrapVoicesOnce(){
  if(_boot) return; _boot = true;
  (async ()=>{
    await voicesReady(4000);
    if(!VOICES.length) await primeVoices();
  })();
  document.removeEventListener('touchstart', bootstrapVoicesOnce, true);
  document.removeEventListener('click', bootstrapVoicesOnce, true);
}
document.addEventListener('touchstart', bootstrapVoicesOnce, true);
document.addEventListener('click', bootstrapVoicesOnce, true);

// Buttons
$("#voiceSearch").addEventListener('input', ()=>renderVoices($("#voiceSearch").value));
$("#voiceSelect").addEventListener('change', ()=>{ liveChange('voice'); });

// Reading engine
const floatCtrl=$("#floatCtrl"); function showFloat(){ floatCtrl.style.display='flex'; } function hideFloat(){ floatCtrl.style.display='none'; }
let RS={chunks:[],i:0,voice:null,rate:1,pitch:1,playing:false,stopping:false,paused:false,lastBoundary:0,cancelForSwitch:false,liveDebounce:null,utter:null,usingImportedVoice:false,importedVoiceId:null};

function chunkText(t, max=700){
  t=(t||'').replace(/\s+/g,' ').trim(); if(!t) return [];
  const out=[], re=/(.+?[.!?]["»']?\s+)|(.+?[\n]|.+?$)/g; let buf='',m;
  while((m=re.exec(t))!==null){ const s=(m[1]||m[2]||'').trim(); if(!s) continue;
    if((buf+' '+s).trim().length>max){ if(buf) out.push(buf.trim()); buf=s; } else buf+=(buf?' ':'')+s; }
  if(buf) out.push(buf.trim()); return out;
}

function envInfo(){
  const ua = navigator.userAgent;
  const hasSS = 'speechSynthesis' in window;
  const voices = speechSynthesis.getVoices() || [];
  const fired = !!speechSynthesis.onvoiceschanged;
  const lines = [
    `UA: ${ua}`,
    `speechSynthesis: ${hasSS ? 'sim' : 'não'}`,
    `onvoiceschanged handler set: ${fired}`,
    `Voices agora: ${voices.length}`,
    ...voices.map(v=>` - ${v.name} — ${v.lang} ${v.localService?'(local)':'(online?)'}`)
  ];
  $("#diag").classList.remove('hidden');
  $("#diag").textContent = lines.join('\n');
}
$("#btnDiag").addEventListener('click', envInfo);

// Start/Pause/Resume/Stop/Next
async function startReading() {
  const text = $("#textInput").value;
  if (!text.trim()) {
    status('Digite ou carregue um texto.');
    return;
  }

  // Se estiver usando uma voz importada, certifique-se de que está selecionada
  if (RS.usingImportedVoice) {
    if (!RS.importedVoiceId) {
      status('❌ Nenhuma voz importada selecionada.');
      return;
    }
  } else {
    // Caso contrário, prepare as vozes nativas
    await voicesReady(1500);
    if (!VOICES.length) await primeVoices();
    await new Promise(r => setTimeout(r, 50));
    RS.voice = VOICES.find(v => v.name === $("#voiceSelect").value) || VOICES.find(v => (v.lang || '').toLowerCase().startsWith('pt-br')) || VOICES[0];
  }

  // Redefinir estado de leitura
  RS.rate = parseFloat($("#rate").value);
  RS.pitch = parseFloat($("#pitch").value);
  RS.chunks = chunkText(text, parseInt($("#chunkLen").value || 700, 10));
  RS.i = 0;
  RS.stopping = false;
  RS.playing = true;
  RS.paused = false;
  RS.cancelForSwitch = false;

  // Pare qualquer síntese anterior
  speechSynthesis.cancel();
  voiceSynthesizer.stop();

  const usingName = RS.usingImportedVoice ?
    'Voz importada' :
    (RS.voice?.name || '(padrão)');
  status(`🔊 Lendo ${RS.chunks.length} blocos — ${usingName}`);
  showFloat();
  speakNext();
}

async function speakNext() {
  if (RS.stopping || RS.i >= RS.chunks.length) {
    RS.playing = false;
    RS.paused = false;
    hideFloat();
    status('✅ Fim da leitura.');
    return;
  }
  const c = RS.chunks[RS.i];
  currentChunkText = c;
  RS.lastBoundary = 0;
  renderHighlight(0);

  try {
    if (RS.usingImportedVoice) {
      // Usa o sintetizador de voz personalizado
      await voiceSynthesizer.speak(c);
      if (!RS.paused && !RS.stopping && !RS.cancelForSwitch) {
        RS.i++;
        speakNext();
      }
    } else {
      // Usa a API nativa do navegador
      const u = new SpeechSynthesisUtterance(c);
      u.voice = RS.voice || null;
      u.lang = (RS.voice && RS.voice.lang) ? RS.voice.lang : 'pt-BR';
      u.rate = RS.rate;
      u.pitch = RS.pitch;
      u.onstart = () => {
        currentChunkText = c;
        RS.lastBoundary = 0;
        renderHighlight(0);
      };
      u.onboundary = e => {
        if (typeof e.charIndex === 'number') {
          RS.lastBoundary = e.charIndex;
          renderHighlight(e.charIndex);
        }
      };
      u.onend = () => {
        if (RS.stopping || RS.cancelForSwitch) return;
        if (!RS.paused) {
          RS.i++;
          speakNext();
        }
      };
      u.onerror = () => {
        RS.i++;
        speakNext();
      };
      RS.utter = u;
      speechSynthesis.speak(u);
    }
  } catch (error) {
    console.error('Erro na leitura:', error);
    RS.i++;
    speakNext(); // Tenta o próximo bloco
  }
}

function pause() {
  if (!RS.playing || RS.paused) return;
  RS.paused = true;
  if (RS.usingImportedVoice) {
    voiceSynthesizer.pause();
  } else {
    if (speechSynthesis.speaking) speechSynthesis.pause();
  }
  status('⏸ Pausado.');
}

function resume() {
  if (!RS.playing || !RS.paused) return;
  RS.paused = false;
  if (RS.usingImportedVoice) {
    voiceSynthesizer.resume();
  } else {
    if (speechSynthesis.paused) speechSynthesis.resume();
  }
  status('⏯ Retomando…');
}

function stop() {
  RS.stopping = true;
  RS.playing = false;
  RS.paused = false;
  RS.chunks = [];
  RS.i = 0;
  voiceSynthesizer.stop();
  speechSynthesis.cancel();
  hideFloat();
  status('⏹ Parado.');
}

function next() {
  if (!RS.playing) return;

  if (RS.usingImportedVoice) {
    voiceSynthesizer.stop();
  } else {
    speechSynthesis.cancel();
  }

  if(!RS.stopping) {
      RS.i++;
      speakNext();
      status('⏭ Adiantado para o próximo bloco.');
  }
}

$("#btnRead").addEventListener('click', startReading);
$("#btnPause").addEventListener('click', pause);
$("#btnResume").addEventListener('click', resume);
$("#btnStop").addEventListener('click', stop);
$("#btnNext").addEventListener('click', next);
$("#fPause").addEventListener('click', pause);
$("#fResume").addEventListener('click', resume);
$("#fStop").addEventListener('click', stop);
$("#fNext").addEventListener('click', next);

// LIVE change logic
function refreshSettingsFromUI() {
  if (RS.usingImportedVoice) return; // Não aplicável para vozes importadas
  RS.voice = VOICES.find(v => v.name === $("#voiceSelect").value) || RS.voice;
  RS.rate = parseFloat($("#rate").value);
  RS.pitch = parseFloat($("#pitch").value);
}

function speakRemainder() {
  if (RS.usingImportedVoice) return; // Não aplicável

  const c = currentChunkText || '';
  const idx = RS.lastBoundary || 0;
  let rest = c.slice(idx);
  if (rest.replace(/\s+/g, '').length < 3) {
    RS.cancelForSwitch = false;
    RS.i++;
    speakNext();
    return;
  }
  const u = new SpeechSynthesisUtterance(rest);
  u.voice = RS.voice || null;
  u.lang = (RS.voice && RS.voice.lang) ? RS.voice.lang : 'pt-BR';
  u.rate = RS.rate;
  u.pitch = RS.pitch;
  u.onstart = () => {
    currentChunkText = rest;
    RS.lastBoundary = 0;
    renderHighlight(0);
  };
  u.onboundary = e => {
    if (typeof e.charIndex === 'number') {
      RS.lastBoundary = e.charIndex;
      renderHighlight(e.charIndex);
    }
  };
  u.onend = () => {
    RS.cancelForSwitch = false;
    if (!RS.paused && !RS.stopping) {
      RS.i++;
      speakNext();
    }
  };
  u.onerror = () => {
    RS.cancelForSwitch = false;
    RS.i++;
    speakNext();
  };
  RS.utter = u;
  speechSynthesis.speak(u);
}

function liveChange(source) {
  if (!RS.playing || RS.usingImportedVoice) {
    refreshSettingsFromUI();
    return;
  }
  refreshSettingsFromUI();
  if (!$("#liveImmediate").checked) {
    status('⚙️ Mudança aplicada no próximo bloco.');
    return;
  }
  try {
    RS.cancelForSwitch = true;
    speechSynthesis.cancel();
  } catch {
    RS.cancelForSwitch = false;
  }
  setTimeout(() => {
    if (RS.cancelForSwitch) {
      speakRemainder();
    }
  }, 50);
}

// Debounce sliders to avoid too many cancels
let debounceTimer=null;
function debounceLive(){
  if(debounceTimer) clearTimeout(debounceTimer);
  debounceTimer=setTimeout(()=> liveChange('debounced'), 220);
}
$("#rate").addEventListener('input', debounceLive);
$("#pitch").addEventListener('input', debounceLive);

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js')
      .then(registration => {
        console.log('Service Worker registrado com sucesso:', registration.scope);
      })
      .catch(error => {
        console.log('Falha ao registrar Service Worker:', error);
      });
  });
}