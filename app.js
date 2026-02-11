// Muay Thai Awangarda – PWA v2 (offline)
// Zakres: grupy, kartoteki zawodników (public + prywatne dla trenera), trening/sparing + obecność,
// ćwiczenia, wyniki, progres, eksport (XLSX/PDF).

const KEY = "awangarda_pwa_v2";
const TRAINER_PIN_DEFAULT = "1234";

const $ = (id) => document.getElementById(id);

let deferredPrompt = null;

const state = load() || seed();

function seed(){
  const today = todayISO();

  const data = {
    config: {
      trainerPin: TRAINER_PIN_DEFAULT,
      trainerMode: false,
      selectedGroup: "Muay Thai Kids",
    },
    groups: [
      "Wszyscy",
      "Muay Thai Kids",
      "Muay Thai Junior",
      "Senior"
    ],
    athletes: [
      {
        id: id(),
        publicName: "Lisek",
        group: "Muay Thai Kids",
        private: {
          firstName: "Piotr",
          lastName: "Lis",
          guardian1: { name: "Ania Lis", phone: "500123456", email: "ania@example.com" },
          guardian2: { name: "", phone: "", email: "" }
        }
      },
      {
        id: id(),
        publicName: "Krzysiu",
        group: "Muay Thai Kids",
        private: {
          firstName: "Krzysztof",
          lastName: "Lis",
          guardian1: { name: "Ania Lis", phone: "500123456", email: "ania@example.com" },
          guardian2: { name: "", phone: "", email: "" }
        }
      },
      {
        id: id(),
        publicName: "Rafał",
        group: "Senior",
        private: {
          firstName: "Rafał",
          lastName: "Kowalski",
          guardian1: { name: "", phone: "", email: "" },
          guardian2: { name: "", phone: "", email: "" }
        }
      }
    ],
    exercises: [
      { id: id(), name: "Pompki", unit: "powt." },
      { id: id(), name: "Brzuszki", unit: "powt." },
      { id: id(), name: "Plank", unit: "sek." }
    ],
    featuredExerciseId: null,
    sessions: [
      // przykładowa sesja dzisiaj dla Kids
      { id: id(), date: today, type: "Trening", group: "Muay Thai Kids", attendance: {} }
    ],
    entries: [
      { id: id(), athleteId: null, exerciseId: null, date: todayISOminus(14), value: 18, note: "" },
      { id: id(), athleteId: null, exerciseId: null, date: todayISOminus(7), value: 24, note: "" },
      { id: id(), athleteId: null, exerciseId: null, date: today, value: 29, note: "po treningu" }
    ]
  };

  // uzupełnij przykładowe wpisy: Lisek + pompki
  const lisek = data.athletes[0];
  const pompki = data.exercises[0];
  data.entries.forEach(e => { e.athleteId = lisek.id; e.exerciseId = pompki.id; });

  // domyślnie wskazane ćwiczenie
  data.featuredExerciseId = pompki.id;

  // przykładowa obecność: zaznacz Lisek i Krzysiu na dziś
  const ses = data.sessions[0];
  ses.attendance[lisek.id] = true;
  ses.attendance[data.athletes[1].id] = true;

  save(data);
  return data;
}

function load(){
  try{
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  }catch{
    return null;
  }
}
function save(obj){ localStorage.setItem(KEY, JSON.stringify(obj)); }
function id(){ return (crypto?.randomUUID?.() || `id_${Math.random().toString(16).slice(2)}_${Date.now()}`); }

function todayISO(){ return new Date().toISOString().slice(0,10); }
function todayISOminus(days){
  const d=new Date();
  d.setDate(d.getDate()-days);
  return d.toISOString().slice(0,10);
}

function escapeHtml(s){
  return String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
}

function isTrainer(){ return !!state.config.trainerMode; }
function selectedGroup(){ return state.config.selectedGroup || "Muay Thai Kids"; }

// ---------- UI: init ----------
function init(){
  $("sessionDate").value = todayISO();
  $("dateInput").value = todayISO();

  // install prompt
  window.addEventListener("beforeinstallprompt", (e)=>{
    e.preventDefault();
    deferredPrompt = e;
    $("installBtn").hidden = false;
  });
  $("installBtn").addEventListener("click", async ()=>{
    if(!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("installBtn").hidden = true;
  });

  // trainer mode
  $("trainerBtn").addEventListener("click", toggleTrainerMode);

  // groups
  $("groupSelect").addEventListener("change", ()=>{
    state.config.selectedGroup = $("groupSelect").value;
    save(state);
    renderAll();
  });
  $("addGroupBtn").addEventListener("click", addGroup);
  $("editGroupBtn").addEventListener("click", editGroup);
  $("deleteGroupBtn").addEventListener("click", deleteGroup);

  // athletes
  $("athleteSearch").addEventListener("input", renderAthletes);
  $("addAthleteBtn").addEventListener("click", addAthlete);

  // sessions
  $("sessionGroup").addEventListener("change", renderAttendanceBox);
  $("sessionDate").addEventListener("change", renderAttendanceBox);
  $("createSessionBtn").addEventListener("click", createOrOpenSession);
  $("deleteSessionBtn").addEventListener("click", deleteTodaySession);

  // exercises
  $("addExercise").addEventListener("click", addExercise);

  // results
  $("saveEntry").addEventListener("click", saveEntry);

  // progress filters
  $("filterAthlete").addEventListener("change", refreshProgress);
  $("filterExercise").addEventListener("change", refreshProgress);

  // export
  $("exportXlsxGroup").addEventListener("click", ()=>exportXlsx({mode:"group"}));
  $("exportXlsxPerson").addEventListener("click", ()=>exportXlsx({mode:"person"}));
  $("exportPdfGroup").addEventListener("click", ()=>exportPdf({mode:"group"}));
  $("exportPdfPerson").addEventListener("click", ()=>exportPdf({mode:"person"}));

  renderAll();

  // service worker
  if("serviceWorker" in navigator){
    window.addEventListener("load", ()=> navigator.serviceWorker.register("sw.js"));
  }
}

function renderAll(){
  renderTrainerButton();
  renderGroups();
  renderAthletes();
  renderSessionGroup();
  renderAttendanceBox();
  renderExercises();
  renderResultForm();
  renderProgressFilters();
  refreshProgress();
}

// ---------- Trainer mode ----------
function renderTrainerButton(){
  $("trainerBtn").textContent = `Tryb trenera: ${isTrainer() ? "WŁ" : "WYŁ"}`;
}

function toggleTrainerMode(){
  if(isTrainer()){
    state.config.trainerMode = false;
    save(state);
    renderAll();
    return;
  }
  const pin = prompt("Podaj PIN trenera:");
  if(pin === null) return;
  if(String(pin) === String(state.config.trainerPin || TRAINER_PIN_DEFAULT)){
    state.config.trainerMode = true;
    save(state);
    renderAll();
  }else{
    alert("Błędny PIN.");
  }
}

// ---------- Groups ----------
function renderGroups(){
  const gs = $("groupSelect");
  gs.innerHTML = "";
  state.groups.forEach(g=>{
    const o=document.createElement("option");
    o.value=g; o.textContent=g;
    if(g===selectedGroup()) o.selected=true;
    gs.appendChild(o);
  });

  // ensure default if missing
  if(!state.groups.includes(selectedGroup())){
    state.config.selectedGroup = "Muay Thai Kids";
    save(state);
  }
}

function addGroup(){
  if(!isTrainer()){ alert("Tylko trener może zarządzać grupami."); return; }
  const name = prompt("Podaj nazwę nowej grupy:");
  if(!name) return;
  const n = name.trim();
  if(!n) return;
  if(state.groups.includes(n)){ alert("Taka grupa już istnieje."); return; }
  state.groups.push(n);
  save(state);
  renderGroups();
  renderSessionGroup();
}

function editGroup(){
  if(!isTrainer()){ alert("Tylko trener może zarządzać grupami."); return; }
  const current = $("groupSelect").value;
  if(current === "Wszyscy"){ alert("Nie edytujemy 'Wszyscy'."); return; }
  const name = prompt(`Zmień nazwę grupy: ${current}`, current);
  if(!name) return;
  const n = name.trim();
  if(!n) return;
  if(state.groups.includes(n) && n!==current){ alert("Taka grupa już istnieje."); return; }

  // rename in groups
  state.groups = state.groups.map(g=>g===current? n : g);
  // update athletes
  state.athletes.forEach(a=>{ if(a.group===current) a.group=n; });
  // update sessions
  state.sessions.forEach(s=>{ if(s.group===current) s.group=n; });

  if(state.config.selectedGroup===current) state.config.selectedGroup = n;

  save(state);
  renderAll();
}

function deleteGroup(){
  if(!isTrainer()){ alert("Tylko trener może zarządzać grupami."); return; }
  const current = $("groupSelect").value;
  if(current === "Wszyscy"){ alert("Nie usuwamy 'Wszyscy'."); return; }

  if(!confirm(`Czy na pewno usunąć grupę "${current}"?\n\nZawodnicy z tej grupy zostaną przeniesieni do "Wszyscy".`)) return;

  state.groups = state.groups.filter(g=>g!==current);
  state.athletes.forEach(a=>{ if(a.group===current) a.group="Wszyscy"; });
  state.sessions = state.sessions.filter(s=>s.group!==current);

  state.config.selectedGroup = "Muay Thai Kids";
  save(state);
  renderAll();
}

// ---------- Athletes ----------
function athletesInSelectedGroup(){
  const g = selectedGroup();
  if(g==="Wszyscy") return state.athletes.slice();
  return state.athletes.filter(a=>a.group===g);
}

function renderAthletes(){
  const q = $("athleteSearch").value.trim().toLowerCase();
  const container = $("athleteListCards");
  container.innerHTML = "";

  const list = athletesInSelectedGroup()
    .filter(a=>a.publicName.toLowerCase().includes(q));

  if(list.length===0){
    container.innerHTML = `<div class="small">Brak zawodników w tej grupie.</div>`;
    return;
  }

  list.forEach(a=>{
    const details = document.createElement("details");
    details.className = "cardMini";

    const summary = document.createElement("summary");
    summary.innerHTML = `
      <div>
        <div style="font-weight:900">${escapeHtml(a.publicName)}</div>
        <div class="small">${escapeHtml(a.group)}</div>
      </div>
      <span class="badge">kartoteka</span>
    `;

    details.appendChild(summary);

    const body = document.createElement("div");
    body.style.marginTop = "10px";

    if(isTrainer()){
      body.innerHTML = `
        <div class="privateBox">
          <div style="font-weight:800; margin-bottom:6px">Dane trenera (niewidoczne publicznie)</div>
          <div class="small"><strong>Imię:</strong> ${escapeHtml(a.private?.firstName||"")}</div>
          <div class="small"><strong>Nazwisko:</strong> ${escapeHtml(a.private?.lastName||"")}</div>
          <div class="small"><strong>Rocznik:</strong> ${escapeHtml(a.private?.year||"")}</div>
          <div style="height:8px"></div>
          <div class="small"><strong>Opiekun 1:</strong> ${escapeHtml(a.private?.guardian1?.name||"")} • ${escapeHtml(a.private?.guardian1?.phone||"")} • ${escapeHtml(a.private?.guardian1?.email||"")}</div>
          <div class="small"><strong>Opiekun 2:</strong> ${escapeHtml(a.private?.guardian2?.name||"")} • ${escapeHtml(a.private?.guardian2?.phone||"")} • ${escapeHtml(a.private?.guardian2?.email||"")}</div>
        </div>
        <div class="row" style="margin-top:10px">
          <button class="btn ghost" data-edit="${a.id}">Edytuj</button>
          <button class="btn danger" data-del="${a.id}">Usuń</button>
        </div>
      `;
    }else{
      body.innerHTML = `<div class="small">Dane prywatne widoczne tylko w trybie trenera.</div>`;
    }

    details.appendChild(body);
    container.appendChild(details);
  });

  container.querySelectorAll("[data-edit]").forEach(btn=>{
    btn.addEventListener("click", ()=> editAthlete(btn.getAttribute("data-edit")));
  });
  container.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=> deleteAthlete(btn.getAttribute("data-del")));
  });
}

function addAthlete(){
  if(!isTrainer()){
    alert("Dodawanie zawodników jest dostępne w trybie trenera.");
    return;
  }

  const publicName = prompt("Ksywa / nazwa publiczna zawodnika:");
  if(!publicName) return;

  const g = selectedGroup()==="Wszyscy" ? "Muay Thai Kids" : selectedGroup();

  const firstName = prompt("Imię (trener):", "");
  const lastName = prompt("Nazwisko (trener):", "");
  const year = prompt("Rocznik (np. 2015):", "");

  const g1name = prompt("Opiekun 1 – imię i nazwisko:", "");
  const g1phone = prompt("Opiekun 1 – telefon:", "");
  const g1email = prompt("Opiekun 1 – e-mail:", "");

  const g2name = prompt("Opiekun 2 – imię i nazwisko (opcjonalnie):", "");
  const g2phone = prompt("Opiekun 2 – telefon (opcjonalnie):", "");
  const g2email = prompt("Opiekun 2 – e-mail (opcjonalnie):", "");

  state.athletes.push({
    id: id(),
    publicName: publicName.trim(),
    group: g,
    private: {
      firstName: (firstName||"").trim(),
      lastName: (lastName||"").trim(),
      year: (year||"").trim(),
      guardian1: { name:(g1name||"").trim(), phone:(g1phone||"").trim(), email:(g1email||"").trim() },
      guardian2: { name:(g2name||"").trim(), phone:(g2phone||"").trim(), email:(g2email||"").trim() }
    }
  });

  save(state);
  renderAll();
}

function editAthlete(athleteId){
  if(!isTrainer()) return;
  const a = state.athletes.find(x=>x.id===athleteId);
  if(!a) return;

  const publicName = prompt("Ksywa / nazwa publiczna:", a.publicName);
  if(!publicName) return;

  // group editable
  const group = prompt("Grupa:", a.group) || a.group;
  if(group && !state.groups.includes(group)){
    alert("Taka grupa nie istnieje. Najpierw dodaj ją w 'Grupa'.");
    return;
  }

  const firstName = prompt("Imię (trener):", a.private?.firstName||"");
  const lastName = prompt("Nazwisko (trener):", a.private?.lastName||"");
  const year = prompt("Rocznik:", a.private?.year||"");

  const g1name = prompt("Opiekun 1 – imię i nazwisko:", a.private?.guardian1?.name||"");
  const g1phone = prompt("Opiekun 1 – telefon:", a.private?.guardian1?.phone||"");
  const g1email = prompt("Opiekun 1 – e-mail:", a.private?.guardian1?.email||"");

  const g2name = prompt("Opiekun 2 – imię i nazwisko:", a.private?.guardian2?.name||"");
  const g2phone = prompt("Opiekun 2 – telefon:", a.private?.guardian2?.phone||"");
  const g2email = prompt("Opiekun 2 – e-mail:", a.private?.guardian2?.email||"");

  a.publicName = publicName.trim();
  a.group = group.trim();
  a.private = a.private || {};
  a.private.firstName = (firstName||"").trim();
  a.private.lastName = (lastName||"").trim();
  a.private.year = (year||"").trim();
  a.private.guardian1 = { name:(g1name||"").trim(), phone:(g1phone||"").trim(), email:(g1email||"").trim() };
  a.private.guardian2 = { name:(g2name||"").trim(), phone:(g2phone||"").trim(), email:(g2email||"").trim() };

  save(state);
  renderAll();
}

function deleteAthlete(athleteId){
  if(!isTrainer()) return;
  const a = state.athletes.find(x=>x.id===athleteId);
  if(!a) return;

  if(!confirm(`Czy na pewno usunąć zawodnika "${a.publicName}"?\n\nZostaną usunięte też jego wpisy i obecności.`)) return;

  state.athletes = state.athletes.filter(x=>x.id!==athleteId);
  state.entries = state.entries.filter(e=>e.athleteId!==athleteId);
  state.sessions.forEach(s=>{ delete s.attendance[athleteId]; });

  save(state);
  renderAll();
}

// ---------- Sessions / attendance ----------
function renderSessionGroup(){
  const sg = $("sessionGroup");
  sg.innerHTML = "";
  state.groups.filter(g=>g!=="Wszyscy").forEach(g=>{
    const o=document.createElement("option");
    o.value=g; o.textContent=g;
    sg.appendChild(o);
  });
  // default to selected group (if not Wszyscy)
  const desired = selectedGroup()==="Wszyscy" ? "Muay Thai Kids" : selectedGroup();
  sg.value = desired;
}

function findSession(date, group){
  return state.sessions.find(s=>s.date===date && s.group===group);
}

function createOrOpenSession(){
  if(!isTrainer()){
    alert("Listę obecności tworzy/edytuje trener (tryb trenera).");
    return;
  }
  const date = $("sessionDate").value || todayISO();
  const group = $("sessionGroup").value;
  const type = $("sessionType").value;

  let s = findSession(date, group);
  if(!s){
    s = { id: id(), date, type, group, attendance: {} };
    state.sessions.push(s);
  }else{
    s.type = type;
  }
  save(state);
  renderAttendanceBox();
  renderResultForm();
}

function deleteTodaySession(){
  if(!isTrainer()){
    alert("Tylko trener.");
    return;
  }
  const date = todayISO();
  const group = $("sessionGroup").value;
  const s = findSession(date, group);
  if(!s){ alert("Brak dzisiejszej sesji dla tej grupy."); return; }
  if(!confirm(`Czy na pewno usunąć dzisiejszą sesję (${date}) dla grupy "${group}"?`)) return;
  state.sessions = state.sessions.filter(x=>x.id!==s.id);
  save(state);
  renderAttendanceBox();
  renderResultForm();
}

function renderAttendanceBox(){
  const box = $("attendanceBox");
  box.innerHTML = "";

  const date = $("sessionDate").value || todayISO();
  const group = $("sessionGroup").value;

  const s = findSession(date, group);

  if(!s){
    box.innerHTML = `<div class="small">Brak sesji na ten dzień i grupę. Kliknij „Utwórz / Otwórz listę obecności”.</div>`;
    return;
  }

  const athletes = state.athletes.filter(a=>a.group===group);

  if(athletes.length===0){
    box.innerHTML = `<div class="small">Brak zawodników w tej grupie.</div>`;
    return;
  }

  athletes.forEach(a=>{
    const row = document.createElement("div");
    row.className = "attRow";
    const checked = !!s.attendance[a.id];

    row.innerHTML = `
      <label>
        <input type="checkbox" ${checked ? "checked" : ""} data-aid="${a.id}">
        <span><strong>${escapeHtml(a.publicName)}</strong> <span class="small">(${escapeHtml(group)})</span></span>
      </label>
      <span class="badge">${escapeHtml(s.type)} • ${escapeHtml(s.date)}</span>
    `;
    box.appendChild(row);
  });

  // disable for non-trainer
  box.querySelectorAll("input[type=checkbox]").forEach(cb=>{
    cb.disabled = !isTrainer();
    cb.addEventListener("change", ()=>{
      const aid = cb.getAttribute("data-aid");
      if(cb.checked) s.attendance[aid]=true;
      else delete s.attendance[aid];
      save(state);
      renderResultForm();
    });
  });
}

// ---------- Exercises ----------
function renderExercises(){
  // dropdown
  const exSel = $("exerciseSelect");
  exSel.innerHTML = "";
  state.exercises.forEach(ex=>{
    const o=document.createElement("option");
    o.value=ex.id; o.textContent=ex.name;
    if(ex.id===state.featuredExerciseId) o.selected=true;
    exSel.appendChild(o);
  });

  // list with edit/delete (trainer only)
  const list = $("exerciseList");
  list.innerHTML = "";
  state.exercises.forEach(ex=>{
    const li=document.createElement("li");
    li.innerHTML = `
      <div>
        <div style="font-weight:800">${escapeHtml(ex.name)}</div>
        <div class="small">${escapeHtml(ex.unit||"")}</div>
      </div>
      <div class="row" style="gap:8px">
        <button class="btn ghost" data-ex-edit="${ex.id}">Edytuj</button>
        <button class="btn danger" data-ex-del="${ex.id}">Usuń</button>
      </div>
    `;
    list.appendChild(li);
  });

  list.querySelectorAll("[data-ex-edit]").forEach(b=>{
    b.addEventListener("click", ()=> editExercise(b.getAttribute("data-ex-edit")));
    b.disabled = !isTrainer();
  });
  list.querySelectorAll("[data-ex-del]").forEach(b=>{
    b.addEventListener("click", ()=> deleteExercise(b.getAttribute("data-ex-del")));
    b.disabled = !isTrainer();
  });

  $("addExercise").disabled = !isTrainer();
  $("newExercise").disabled = !isTrainer();
}

function addExercise(){
  if(!isTrainer()) return;
  const val = $("newExercise").value.trim();
  if(!val) return;
  const name = val[0].toUpperCase()+val.slice(1);
  if(state.exercises.some(e=>e.name.toLowerCase()===name.toLowerCase())){
    alert("Takie ćwiczenie już istnieje.");
    return;
  }
  state.exercises.push({ id:id(), name, unit:"powt." });
  $("newExercise").value = "";
  save(state);
  renderAll();
}

function editExercise(exId){
  if(!isTrainer()) return;
  const ex = state.exercises.find(e=>e.id===exId);
  if(!ex) return;
  const name = prompt("Nazwa ćwiczenia:", ex.name);
  if(!name) return;
  const unit = prompt("Jednostka (np. powt., sek., min):", ex.unit||"") || ex.unit;
  ex.name = name.trim();
  ex.unit = unit.trim();
  save(state);
  renderAll();
}

function deleteExercise(exId){
  if(!isTrainer()) return;
  const ex = state.exercises.find(e=>e.id===exId);
  if(!ex) return;

  if(!confirm(`Czy na pewno usunąć ćwiczenie "${ex.name}"?\n\nZostaną usunięte też wpisy tego ćwiczenia.`)) return;

  state.exercises = state.exercises.filter(e=>e.id!==exId);
  state.entries = state.entries.filter(en=>en.exerciseId!==exId);

  if(state.featuredExerciseId===exId){
    state.featuredExerciseId = state.exercises[0]?.id || null;
  }

  save(state);
  renderAll();
}

// ---------- Result form ----------
function renderResultForm(){
  const g = selectedGroup();
  const date = todayISO();

  // list athletes suggested:
  // if there's a session today for selected group (or sessionGroup), show only present
  // else show athletes in selected group
  let candidates = [];
  let hint = "";

  // figure group for "today attendance" = selectedGroup if not Wszyscy, else sessionGroup selection
  const group = (g==="Wszyscy") ? ($("sessionGroup").value || "Muay Thai Kids") : g;
  const s = findSession(date, group);

  if(s){
    const presentIds = Object.keys(s.attendance).filter(aid=>s.attendance[aid]);
    candidates = state.athletes.filter(a=>presentIds.includes(a.id));
    hint = `Podpowiedzi z obecności: ${group} • ${date}`;
  }else{
    candidates = (g==="Wszyscy") ? state.athletes.slice() : state.athletes.filter(a=>a.group===g);
    hint = `Brak dzisiejszej listy obecności – pokazuję zawodników z grupy: ${g}`;
  }

  // ensure not empty
  if(candidates.length===0){
    candidates = (g==="Wszyscy") ? state.athletes.slice() : state.athletes.filter(a=>a.group===g);
    hint = `Brak obecnych – pokazuję zawodników z grupy: ${g}`;
  }

  const sel = $("athleteSelect");
  sel.innerHTML = "";
  candidates.forEach(a=>{
    const o=document.createElement("option");
    o.value=a.id; o.textContent=`${a.publicName} (${a.group})`;
    sel.appendChild(o);
  });

  $("athleteHint").textContent = hint;

  // exercise list already rendered in renderExercises()
  $("dateInput").value = $("dateInput").value || todayISO();
}

function saveEntry(){
  const athleteId = $("athleteSelect").value;
  const exerciseId = $("exerciseSelect").value;
  const date = $("dateInput").value || todayISO();
  const value = Number($("valueInput").value);
  const note = $("noteInput").value.trim();

  if(!athleteId || !exerciseId){
    alert("Wybierz zawodnika i ćwiczenie.");
    return;
  }
  if(!Number.isFinite(value) || value < 0){
    alert("Wpisz poprawny wynik (liczba).");
    return;
  }

  state.entries.push({ id:id(), athleteId, exerciseId, date, value, note });
  state.entries.sort((a,b)=>a.date.localeCompare(b.date));

  $("valueInput").value = "";
  $("noteInput").value = "";

  save(state);
  refreshProgress();
}

// ---------- Progress ----------
function renderProgressFilters(){
  // athletes filter: all + selected group athletes
  const fa = $("filterAthlete");
  fa.innerHTML = "";
  const optAll = document.createElement("option");
  optAll.value = "ALL";
  optAll.textContent = "Wszyscy";
  fa.appendChild(optAll);

  const list = (selectedGroup()==="Wszyscy") ? state.athletes : athletesInSelectedGroup();
  list.forEach(a=>{
    const o=document.createElement("option");
    o.value=a.id; o.textContent=a.publicName;
    fa.appendChild(o);
  });

  // exercises
  const fe = $("filterExercise");
  fe.innerHTML = "";
  const optE = document.createElement("option");
  optE.value = "ALL";
  optE.textContent = "Wszystkie";
  fe.appendChild(optE);
  state.exercises.forEach(ex=>{
    const o=document.createElement("option");
    o.value=ex.id; o.textContent=ex.name;
    fe.appendChild(o);
  });

  // defaults
  if(!fa.value) fa.value = "ALL";
  if(!fe.value) fe.value = state.featuredExerciseId || "ALL";
}

function refreshProgress(){
  const fa = $("filterAthlete").value;
  const fe = $("filterExercise").value;

  const filtered = state.entries.filter(e=>{
    const okA = (fa==="ALL") || e.athleteId===fa;
    const okE = (fe==="ALL") || e.exerciseId===fe;
    return okA && okE;
  });

  renderStats(filtered);
  renderHistory(filtered);
  renderChart(filtered);
}

function renderStats(entries){
  const statsEl = $("stats");
  statsEl.innerHTML = "";
  if(entries.length === 0){
    statsEl.appendChild(pill("Brak danych dla filtra"));
    return;
  }

  const values = entries.map(e=>e.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const first = entries[0].value;
  const last = entries[entries.length-1].value;
  const delta = last - first;

  statsEl.appendChild(pill(`Wpisów: ${entries.length}`));
  statsEl.appendChild(pill(`Min: ${min}`));
  statsEl.appendChild(pill(`Max: ${max}`));
  statsEl.appendChild(pill(`Pierwszy: ${first}`));
  statsEl.appendChild(pill(`Ostatni: ${last}`));
  statsEl.appendChild(pill(`Zmiana: ${delta >= 0 ? "+" : ""}${delta}`));
}
function pill(text){
  const d = document.createElement("div");
  d.className = "pill";
  d.textContent = text;
  return d;
}

function renderHistory(entries){
  const history = $("history");
  history.innerHTML = "";
  if(entries.length === 0){
    history.innerHTML = `<div class="small">Brak wpisów.</div>`;
    return;
  }

  // newest first
  [...entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,80).forEach(e=>{
    const a = state.athletes.find(x=>x.id===e.athleteId);
    const ex = state.exercises.find(x=>x.id===e.exerciseId);
    const row = document.createElement("div");
    row.className = "entry";
    row.innerHTML = `
      <div>
        <div><strong>${escapeHtml(a?.publicName||"")}</strong> • ${escapeHtml(ex?.name||"")}</div>
        <div class="small">${e.date}${e.note ? " • " + escapeHtml(e.note) : ""}</div>
      </div>
      <div style="text-align:right">
        <div style="font-weight:900; font-size:18px">${e.value}</div>
        <button class="btn danger" style="padding:6px 10px; border-radius:10px" data-del="${e.id}">Usuń</button>
      </div>
    `;
    history.appendChild(row);
  });

  history.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const idv = btn.getAttribute("data-del");
      if(!confirm("Czy na pewno usunąć ten wpis z historii?")) return;
      state.entries = state.entries.filter(x=>x.id!==idv);
      save(state);
      refreshProgress();
    });
  });

  // only trainer can delete history? user asked confirm; not role restricted. keep for all.
}

function renderChart(entries){
  const svg = $("chart");
  svg.innerHTML = "";

  if(entries.length < 2){
    svg.innerHTML = `<text x="20" y="40" fill="rgba(226,232,240,.75)" font-size="14">
      Dodaj co najmniej 2 wpisy, żeby zobaczyć wykres.
    </text>`;
    return;
  }

  const data = [...entries].sort((a,b)=>a.date.localeCompare(b.date));

  const w = 800, h = 260;
  const pad = {l:50, r:20, t:20, b:40};

  const vals = data.map(d=>d.value);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);

  const x = (i)=> pad.l + (i*(w-pad.l-pad.r)/(data.length-1));
  const y = (v)=> {
    const range = (maxV-minV) || 1;
    return pad.t + (h-pad.t-pad.b) * (1 - (v-minV)/range);
  };

  svg.appendChild(line(pad.l, pad.t, pad.l, h-pad.b, 2, "rgba(148,163,184,.35)"));
  svg.appendChild(line(pad.l, h-pad.b, w-pad.r, h-pad.b, 2, "rgba(148,163,184,.35)"));

  svg.appendChild(textEl(10, pad.t+5, `${maxV}`, 12, "rgba(226,232,240,.75)"));
  svg.appendChild(textEl(10, h-pad.b, `${minV}`, 12, "rgba(226,232,240,.75)"));

  let dPath = "";
  data.forEach((pt,i)=>{
    const X = x(i), Y = y(pt.value);
    dPath += (i===0?`M ${X} ${Y}`:` L ${X} ${Y}`);
  });

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", dPath);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "rgba(56,189,248,.95)");
  path.setAttribute("stroke-width", "3");
  path.setAttribute("stroke-linecap", "round");
  svg.appendChild(path);

  data.forEach((pt,i)=>{
    const X = x(i), Y = y(pt.value);
    svg.appendChild(circle(X, Y, 5, "rgba(34,197,94,.95)"));
    if(i===0 || i===data.length-1){
      svg.appendChild(textEl(X-24, h-14, pt.date.slice(5), 11, "rgba(226,232,240,.7)"));
    }
  });
}
function line(x1,y1,x2,y2,sw,stroke){
  const el = document.createElementNS("http://www.w3.org/2000/svg","line");
  el.setAttribute("x1",x1); el.setAttribute("y1",y1);
  el.setAttribute("x2",x2); el.setAttribute("y2",y2);
  el.setAttribute("stroke",stroke);
  el.setAttribute("stroke-width",sw);
  return el;
}
function circle(cx,cy,r,fill){
  const el = document.createElementNS("http://www.w3.org/2000/svg","circle");
  el.setAttribute("cx",cx); el.setAttribute("cy",cy);
  el.setAttribute("r",r);
  el.setAttribute("fill",fill);
  return el;
}
function textEl(x,y,txt,size,fill){
  const el = document.createElementNS("http://www.w3.org/2000/svg","text");
  el.setAttribute("x",x); el.setAttribute("y",y);
  el.setAttribute("font-size",size);
  el.setAttribute("fill",fill);
  el.textContent = txt;
  return el;
}

// ---------- Export ----------
// XLSX: generujemy prosty plik "Excel-compatible" (HTML table) – otwiera się w Excelu.
// PDF: otwieramy okno z raportem i uruchamiamy druk (zapisz jako PDF).
function exportRows(mode){
  const g = selectedGroup();
  const exerciseFilter = $("filterExercise").value;

  // determine athlete filter if person mode
  let athleteId = $("filterAthlete").value;
  if(mode==="person"){
    if(athleteId==="ALL"){
      alert("Wybierz konkretną osobę w filtrze 'Filtr zawodnik'.");
      return null;
    }
  }else{
    athleteId = null;
  }

  const allowedAthletes = (g==="Wszyscy")
    ? state.athletes
    : state.athletes.filter(a=>a.group===g);

  const allowedIds = new Set(allowedAthletes.map(a=>a.id));

  const rows = state.entries
    .filter(e => allowedIds.has(e.athleteId))
    .filter(e => (athleteId ? e.athleteId===athleteId : true))
    .filter(e => (exerciseFilter==="ALL" ? true : e.exerciseId===exerciseFilter))
    .map(e=>{
      const a = state.athletes.find(x=>x.id===e.athleteId);
      const ex = state.exercises.find(x=>x.id===e.exerciseId);
      return {
        date: e.date,
        athlete: a?.publicName||"",
        group: a?.group||"",
        exercise: ex?.name||"",
        value: e.value,
        unit: ex?.unit||"",
        note: e.note||""
      };
    });

  return { rows, group: g, athleteId };
}

function downloadBlob(blob, filename){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(()=>{
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 400);
}

function exportXlsx({mode}){
  const data = exportRows(mode);
  if(!data) return;
  const rows = data.rows;

  if(rows.length===0){
    alert("Brak danych do eksportu dla wybranych filtrów.");
    return;
  }

  const title = mode==="person" ? "Raport_osoba" : "Raport_grupa";
  const stamp = todayISO().replaceAll("-","");
  const filename = `${title}_${stamp}.xlsx`;

  // HTML table (Excel-compatible)
  let html = `<html><head><meta charset="UTF-8"></head><body>`;
  html += `<h2>Muay Thai Awangarda – eksport</h2>`;
  html += `<table border="1" cellspacing="0" cellpadding="4">`;
  html += `<tr><th>Data</th><th>Zawodnik</th><th>Grupa</th><th>Ćwiczenie</th><th>Wynik</th><th>Jednostka</th><th>Notatka</th></tr>`;
  rows.forEach(r=>{
    html += `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.athlete)}</td><td>${escapeHtml(r.group)}</td><td>${escapeHtml(r.exercise)}</td><td>${r.value}</td><td>${escapeHtml(r.unit)}</td><td>${escapeHtml(r.note)}</td></tr>`;
  });
  html += `</table></body></html>`;

  const blob = new Blob([html], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  downloadBlob(blob, filename);
  $("exportStatus").textContent = `Pobrano: ${filename}`;
}

function exportPdf({mode}){
  const data = exportRows(mode);
  if(!data) return;
  const rows = data.rows;
  if(rows.length===0){
    alert("Brak danych do eksportu dla wybranych filtrów.");
    return;
  }

  const w = window.open("", "_blank");
  if(!w){ alert("Zablokowane okno pop-up. Zezwól na pop-upy."); return; }

  const title = mode==="person" ? "Raport (osoba)" : "Raport (grupa)";
  const style = `
    <style>
      body{font-family:Arial, sans-serif; padding:18px;}
      h2{margin:0 0 10px 0;}
      .meta{color:#555; margin-bottom:12px;}
      table{width:100%; border-collapse:collapse; font-size:12px;}
      th,td{border:1px solid #999; padding:6px; text-align:left;}
      th{background:#eee;}
      .logo{width:80px; height:80px; object-fit:contain;}
      @media print { button{display:none;} }
    </style>
  `;

  const stamp = new Date().toLocaleString();
  let html = `<!doctype html><html><head><meta charset="utf-8">${style}<title>${title}</title></head><body>`;
  html += `<div style="display:flex; gap:14px; align-items:center;">`;
  html += `<img class="logo" src="${location.origin + location.pathname.replace(/\/[^\/]*$/, '/') + 'icon-192.png'}" />`;
  html += `<div><h2>${title}</h2><div class="meta">${escapeHtml(stamp)}</div></div></div>`;
  html += `<button onclick="window.print()">Drukuj / Zapisz jako PDF</button>`;
  html += `<table><tr><th>Data</th><th>Zawodnik</th><th>Grupa</th><th>Ćwiczenie</th><th>Wynik</th><th>Notatka</th></tr>`;
  rows.forEach(r=>{
    html += `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.athlete)}</td><td>${escapeHtml(r.group)}</td><td>${escapeHtml(r.exercise)}</td><td>${r.value} ${escapeHtml(r.unit)}</td><td>${escapeHtml(r.note)}</td></tr>`;
  });
  html += `</table></body></html>`;

  w.document.open();
  w.document.write(html);
  w.document.close();

  $("exportStatus").textContent = `Otworzono raport PDF – użyj Drukuj → Zapisz jako PDF.`;
}

// boot
init();
