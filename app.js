(() => {
  "use strict";
  const $ = (s, root=document) => root.querySelector(s);
  const bank = window.QUESTION_BANK || [];
  const STATS_KEY = "epsTopikStatsV2";
  const SESSION_KEY = "epsTopikActiveSessionV1";
  const stats = JSON.parse(localStorage.getItem(STATS_KEY) || '{"done":0,"correct":0,"sessions":0}');
  let session = null, timerId = null, finished = false;

  const modal = $("#quizModal"), content = $("#quizContent");
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fmt = sec => `${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`;

  function saveStats(){ localStorage.setItem(STATS_KEY, JSON.stringify(stats)); renderStats(); }
  function renderStats(){
    $("#totalDone").textContent = stats.done;
    $("#accuracy").textContent = stats.done ? `${Math.round(stats.correct/stats.done*100)}%` : "—";
    $("#sessions").textContent = stats.sessions;
  }
  function persistSession(){
    if(!session || finished) return;
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
  function removeSavedSession(){ localStorage.removeItem(SESSION_KEY); }
  function startSession(list, mode){
    if(!list.length) return alert("Belum ada soal untuk sesi ini.");
    if(timerId) clearInterval(timerId);
    session = {
      ids:list.map(q=>q.id), mode, current:0,
      answers:{}, marked:[],
      duration: mode==="exam" ? list.length*60 : 0,
      remaining: mode==="exam" ? list.length*60 : 0,
      startedAt:Date.now()
    };
    finished=false;
    modal.classList.remove("hidden");
    $("#quizEyebrow").textContent = mode==="exam" ? "MODE SIMULASI UJIAN" : "MODE LATIHAN";
    $("#quizTitle").textContent = mode==="exam" ? "Tryout EPS-TOPIK" : "Latihan EPS-TOPIK";
    persistSession();
    renderQuestion();
    if(mode==="exam") startTimer();
  }
  function questions(){ return session.ids.map(id=>bank.find(q=>q.id===id)).filter(Boolean); }
  function currentQuestion(){ return questions()[session.current]; }
  function startTimer(){
    updateTimer();
    timerId=setInterval(()=>{
      if(!session || finished) return;
      session.remaining=Math.max(0,session.remaining-1);
      persistSession(); updateTimer();
      if(session.remaining<=0){clearInterval(timerId);timerId=null;finishSession(true);}
    },1000);
  }
  function updateTimer(){
    const el=$("#timerDisplay"); if(!el || !session || session.mode!=="exam") return;
    el.textContent=fmt(session.remaining);
    el.parentElement.classList.toggle("warning",session.remaining<=300);
  }
  function renderQuestion(){
    const list=questions(), q=currentQuestion();
    if(!q){finishSession(false);return;}
    const chosen=session.answers[q.id];
    const answered=Object.keys(session.answers).length;
    const marked=session.marked.includes(q.id);
    const pct=(answered/list.length)*100;
    content.innerHTML=`
      <div class="quiz-body">
        <section class="question-area">
          <div class="quiz-toolbar">
            <span class="question-kicker">${escapeHTML(window.CATEGORY_LABELS[q.category]||"Campuran")} · Soal ${session.current+1} dari ${list.length}</span>
            ${session.mode==="exam"?'<div class="timer-box"><span>◷</span><span id="timerDisplay"></span></div>':'<span class="muted">Mode belajar tanpa batas waktu</span>'}
          </div>
          <div class="quiz-progress"><span style="width:${pct}%"></span></div>
          <div class="question-text">${escapeHTML(q.question)}</div>
          <p class="question-translation">${escapeHTML(q.translation||"")}</p>
          ${q.audio?`<audio controls class="audio-player" src="${escapeHTML(q.audio)}">Browser tidak mendukung audio.</audio>`:""}
          <div class="answer-list">${q.options.map((opt,i)=>`<button class="answer-option ${chosen===i?"selected":""}" data-option="${i}"><span class="option-letter">${"ABCD"[i]}</span><span>${escapeHTML(opt)}</span></button>`).join("")}</div>
          <div class="question-actions">
            <div class="left"><button class="btn btn-small btn-outline" id="prevBtn" ${session.current===0?"disabled":""}>← Sebelumnya</button><button class="btn btn-small btn-outline" id="markBtn">${marked?"★ Ditandai":"☆ Tandai"}</button></div>
            <div class="right"><button class="btn btn-small btn-primary" id="nextBtn">${session.current===list.length-1?"Tinjau jawaban":"Berikutnya →"}</button></div>
          </div>
        </section>
        <aside class="quiz-sidebar">
          <div class="side-title"><span>Navigasi soal</span><span>${answered}/${list.length}</span></div>
          <p class="side-sub">Pilih nomor untuk berpindah soal.</p>
          <div class="question-grid">${list.map((item,i)=>`<button class="qnav ${i===session.current?"current ":""}${session.answers[item.id]!==undefined?"answered ":""}${session.marked.includes(item.id)?"marked":""}" data-goto="${i}" aria-label="Soal ${i+1}">${i+1}</button>`).join("")}</div>
          <div class="legend"><span><i class="lg-answered"></i> Terjawab</span><span><i></i> Kosong</span><span><i class="lg-marked"></i> Ditandai</span></div>
          <button class="btn btn-primary side-submit" id="finishBtn">Selesaikan ujian</button>
          <p class="exam-note">Jawaban tersimpan otomatis di sesi ini pada browser yang sama.</p>
        </aside>
      </div>`;
    if(session.mode==="exam") updateTimer();
    content.querySelectorAll("[data-option]").forEach(btn=>btn.addEventListener("click",()=>{
      session.answers[q.id]=Number(btn.dataset.option);
      persistSession(); renderQuestion();
    }));
    content.querySelectorAll("[data-goto]").forEach(btn=>btn.addEventListener("click",()=>goTo(Number(btn.dataset.goto))));
    $("#prevBtn").addEventListener("click",()=>goTo(session.current-1));
    $("#nextBtn").addEventListener("click",()=>session.current===list.length-1?showReviewConfirm():goTo(session.current+1));
    $("#markBtn").addEventListener("click",toggleMark);
    $("#finishBtn").addEventListener("click",showReviewConfirm);
  }
  function goTo(index){ if(index<0||index>=session.ids.length)return;session.current=index;persistSession();renderQuestion(); }
  function toggleMark(){
    const id=currentQuestion().id;
    session.marked=session.marked.includes(id)?session.marked.filter(x=>x!==id):[...session.marked,id];
    persistSession();renderQuestion();
  }
  function showReviewConfirm(){
    const list=questions(), answered=Object.keys(session.answers).length;
    const unanswered=list.length-answered, marked=session.marked.length;
    content.innerHTML=`<div class="result-wrap">
      <span class="eyebrow">PEMERIKSAAN AKHIR</span><h2 style="color:var(--green);margin:8px 0">Periksa jawabanmu</h2>
      <p class="muted">Pastikan tidak ada soal yang terlewat sebelum mengakhiri sesi.</p>
      <div class="confirm-card"><b>Ringkasan pengerjaan</b><div class="confirm-stats"><div><strong>${answered}</strong><small>Terjawab</small></div><div><strong>${unanswered}</strong><small>Belum dijawab</small></div><div><strong>${marked}</strong><small>Ditandai</small></div></div>
      <p>${unanswered?`Masih ada ${unanswered} soal yang belum dijawab.`:"Semua soal sudah memiliki jawaban."} ${marked?`${marked} soal ditandai untuk diperiksa kembali.`:""}</p></div>
      <div class="result-actions"><button class="btn btn-ghost" id="backToExam">← Kembali ke soal</button><button class="btn btn-primary" id="confirmFinish">Ya, akhiri sesi</button></div>
    </div>`;
    $("#backToExam").addEventListener("click",()=>{session.current=0;persistSession();renderQuestion()});
    $("#confirmFinish").addEventListener("click",()=>finishSession(false));
  }
  function finishSession(auto=false){
    if(!session||finished)return;
    finished=true;if(timerId){clearInterval(timerId);timerId=null;}
    const list=questions(), answered=Object.keys(session.answers).length;
    let correct=0;
    list.forEach(q=>{if(session.answers[q.id]===q.answer)correct++;});
    const wrong=answered-correct, blank=list.length-answered, pct=Math.round(correct/list.length*100);
    stats.done+=answered;stats.correct+=correct;stats.sessions++;saveStats();removeSavedSession();
    const elapsed=session.mode==="exam"?session.duration-session.remaining:0;
    content.innerHTML=`<div class="result-wrap">
      <div class="result-hero"><div><span class="eyebrow light">${auto?"WAKTU HABIS":"SESI SELESAI"}</span><h2>Hasil latihanmu</h2><p>${session.mode==="exam"?"Simulasi tryout EPS-TOPIK":"Latihan per kategori"} · ${list.length} soal</p></div><div class="score-ring"><strong>${pct}%</strong></div></div>
      <div class="result-metrics"><div class="metric"><b>${correct}</b><small>Jawaban benar</small></div><div class="metric"><b>${wrong}</b><small>Jawaban salah</small></div><div class="metric"><b>${blank}</b><small>Tidak dijawab</small></div></div>
      <p class="muted">${session.mode==="exam"?`Waktu digunakan: ${fmt(elapsed)}. `:""}Hasil ini merupakan evaluasi latihan, bukan prediksi atau nilai resmi kelulusan.</p>
      <h3 class="review-title">Pembahasan dan tinjau jawaban</h3>
      <div class="review-list">${list.map((q,i)=>{
        const ans=session.answers[q.id], ok=ans===q.answer;
        const vocab=(q.vocabulary||[]).map(v=>`<li><b>${escapeHTML(v[0])}</b> — ${escapeHTML(v[1])}</li>`).join("");
        return `<details class="review-item"><summary>Soal ${i+1} · ${ans===undefined?"Tidak dijawab":ok?"Benar":"Salah"} ${session.marked.includes(q.id)?"· ★ Ditandai":""}</summary><p><b>${escapeHTML(q.question)}</b><br>${escapeHTML(q.translation||"")}</p><p class="${ok?"right-answer":"wrong-answer"}">Jawabanmu: ${ans===undefined?"Tidak dijawab":`${"ABCD"[ans]}. ${escapeHTML(q.options[ans])}`}</p><p class="right-answer">Jawaban benar: ${"ABCD"[q.answer]}. ${escapeHTML(q.options[q.answer])}</p><p>${escapeHTML(q.explanation||"Belum ada pembahasan.")}</p>${vocab?`<p><b>Kosakata:</b></p><ul>${vocab}</ul>`:""}</details>`;
      }).join("")}</div>
      <div class="result-actions"><button class="btn btn-primary" id="homeBtn">Selesai dan kembali</button><button class="btn btn-ghost" id="retryBtn">Ulangi sesi</button></div>
    </div>`;
    $("#homeBtn").addEventListener("click",closeModal);
    $("#retryBtn").addEventListener("click",()=>startSession(list,session.mode));
  }
  function closeModal(){
    if(timerId){clearInterval(timerId);timerId=null;}
    modal.classList.add("hidden");session=null;finished=false;
  }
  function beginCategory(category){
    const list=bank.filter(q=>q.category===category);
    startSession(list,"practice");
  }
  document.querySelectorAll("[data-category]").forEach(btn=>btn.addEventListener("click",()=>beginCategory(btn.dataset.category)));
  $("#startTryout").addEventListener("click",()=>{
    // Untuk demo, gunakan seluruh bank yang tersedia. Soal diacak tiap sesi.
    const shuffled=[...bank].sort(()=>Math.random()-.5);
    startSession(shuffled,"exam");
  });
  $("#closeQuiz").addEventListener("click",()=>{
    if(session&&!finished&&session.mode==="exam"){
      if(confirm("Keluar dari tryout? Sesi aktif akan ditinggalkan dan timer berhenti."))closeModal();
    }else closeModal();
  });
  $("#mobileMenu").addEventListener("click",()=>$("#mainNav").classList.toggle("open"));
  $("#mainNav").querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>$("#mainNav").classList.remove("open")));
  renderStats();
})();