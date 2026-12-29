/* Metrônomo do tocatudo (tocatudo.com), versão independente. Código próprio da TOCATU.
   O motor e a tela são os do site; aqui só mudou o que fica em volta (ícones, avisos e onde as preferências são guardadas). */
(function () {
  'use strict';
  function inicia() {
    var raiz = document.getElementById('tocatudo'), CHAVE = 'tocatudo-metronomo:v1', D = { p: { met: { bpm: 90, comp: '4/4', sub: 1, acento: true } } };
    if (!raiz) return;
    try { Object.assign(D.p.met, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch (e) {}
    function salva() { try { localStorage.setItem(CHAVE, JSON.stringify(D.p.met)); } catch (e) {} }
    function t(s) { return s; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function $(s, el) { return (el || raiz).querySelector(s); }
    function $$(s, el) { return Array.prototype.slice.call((el || raiz).querySelectorAll(s)); }
    var IC = { menos: '<path d="M5 12h14"/>', mais: '<path d="M12 5v14M5 12h14"/>', toca: '<path d="M7 4l13 8-13 8z"/>', pausa: '<path d="M8 5v14M16 5v14"/>', hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 5V4a1.5 1.5 0 0 1 3 0v7M14 6a1.5 1.5 0 0 1 3 0v6M17 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.6-2.2L4 14.5a1.6 1.6 0 0 1 2.4-2L8 14"/>' };
    function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + IC[n] + '</svg>'; }
    function aviso(s) { var a = $('#tt-aviso'); a.textContent = s; a.hidden = false; }
    var rolando = false, micOn = false;      // no site: rolagem da cifra e microfone do afinador

    // ---------- som ----------
    var actx = null;
    function audio() {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!actx && C) actx = new C();
      if (actx && actx.state === 'suspended') actx.resume();
      return actx;
    }
    function bipe(quando, freq, vol, dur) {
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, quando); g.gain.exponentialRampToValueAtTime(vol, quando + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, quando + dur);
      o.connect(g); g.connect(actx.destination); o.start(quando); o.stop(quando + dur + 0.02);
    }
    var trava = null;
    function telaLigada(sim) {
      if (sim) { if (!trava && navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (l) { trava = l; l.addEventListener('release', function () { trava = null; }); }).catch(function () {}); }
      else if (trava) { try { trava.release(); } catch (e) {} trava = null; }
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Met.on) telaLigada(true); });

    // ---------- motor ----------
    var COMPS = { '2/4': [2, []], '3/4': [3, []], '4/4': [4, []], '5/4': [5, [3]], '6/8': [6, [3]], '7/8': [7, [2, 4]], '12/8': [12, [3, 6, 9]] };
    var Met = { on: false, bpm: 90, comp: '4/4', sub: 1, acento: true, i: 0, prox: 0, tm: 0, ouve: [] };
    function metPasso() {
      var n = COMPS[Met.comp][0], medios = COMPS[Met.comp][1], passo = 60 / Met.bpm / Met.sub;
      while (Met.prox < actx.currentTime + 0.12) {
        var tempo = Math.floor(Met.i / Met.sub) % n, noTempo = Met.i % Met.sub === 0, forte = noTempo && tempo === 0 && Met.acento, medio = noTempo && medios.indexOf(tempo) >= 0;
        bipe(Met.prox, forte ? 1568 : noTempo ? (medio ? 1175 : 988) : 740, forte ? 0.5 : noTempo ? 0.32 : 0.14, noTempo ? 0.05 : 0.03);
        if (noTempo) (function (b, f, q) { setTimeout(function () { if (Met.on) Met.ouve.forEach(function (fn) { fn(b, f); }); }, Math.max(0, (q - actx.currentTime) * 1000)); })(tempo, forte, Met.prox);
        Met.prox += passo; Met.i++;
      }
    }
    function metLiga(sim) {
      if (sim === Met.on) return;
      if (sim) { if (!audio()) { aviso(t('Este navegador não toca o som do metrônomo.')); return; } Met.on = true; Met.i = 0; Met.prox = actx.currentTime + 0.08; metPasso(); Met.tm = setInterval(metPasso, 25); telaLigada(true); }
      else { Met.on = false; clearInterval(Met.tm); Met.ouve.forEach(function (fn) { fn(-1, false); }); if (!rolando && !micOn) telaLigada(false); }
      pintaMet();
    }
    function metAjusta(o) {
      if (o.bpm != null) Met.bpm = Math.max(30, Math.min(260, Math.round(o.bpm) || 90));
      if (o.comp && COMPS[o.comp]) Met.comp = o.comp;
      if (o.sub) Met.sub = o.sub;
      if (o.acento != null) Met.acento = !!o.acento;
      if (Met.on) { Met.i = 0; Met.prox = actx.currentTime + 0.05; }
    }

    // ---------- tela ----------
    var toques = [];
    function andamento(b) { return b < 60 ? 'Largo' : b < 76 ? 'Adagio' : b < 108 ? 'Andante' : b < 120 ? 'Moderato' : b < 168 ? 'Allegro' : b < 200 ? 'Presto' : 'Prestissimo'; }
    function telaMet() {
      var M = $('#tt-metronomo'), m = D.p.met;
      metAjusta({ bpm: m.bpm, comp: m.comp, sub: m.sub, acento: m.acento });
      M.innerHTML = '<div class="card tt-met"><div class="tt-met-luz" id="tt-luz" aria-hidden="true"></div>'
        + '<div class="tt-met-bpm"><button type="button" data-m="-1" aria-label="' + esc(t('Diminuir o andamento')) + '">' + ic('menos') + '</button><p><output id="tt-bpm"></output><span>BPM</span></p><button type="button" data-m="1" aria-label="' + esc(t('Aumentar o andamento')) + '">' + ic('mais') + '</button></div>'
        + '<p class="tt-met-nome" id="tt-anda" translate="no"></p>'
        + '<input type="range" id="tt-faixa" min="30" max="260" step="1" aria-label="' + esc(t('Andamento em batidas por minuto')) + '">'
        + '<div class="tt-linha"><label>' + esc(t('Compasso')) + '<select id="tt-comp">' + Object.keys(COMPS).map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select></label>'
        + '<label>' + esc(t('Divisão do tempo')) + '<select id="tt-sub"><option value="1">' + esc(t('Só o tempo')) + '</option><option value="2">' + esc(t('Em 2 (colcheias)')) + '</option><option value="3">' + esc(t('Em 3 (tercinas)')) + '</option><option value="4">' + esc(t('Em 4 (semicolcheias)')) + '</option></select></label></div>'
        + '<label class="tt-check"><input type="checkbox" id="tt-acento"> ' + esc(t('Marcar o primeiro tempo com um som mais agudo')) + '</label>'
        + '<div class="tt-acoes"><button type="button" class="btn go tt-grande" id="tt-mgo"></button><button type="button" class="btn ghost" id="tt-tap">' + ic('hand') + '<span>' + esc(t('Marcar o ritmo')) + '</span></button></div>'
        + '<p class="muted">' + esc(t('Para descobrir o BPM de uma música, toque em Marcar o ritmo junto com ela. No computador, a barra de espaço começa e para.')) + '</p></div>';
      $('#tt-comp').value = Met.comp; $('#tt-sub').value = String(Met.sub); $('#tt-acento').checked = Met.acento;
      function guarda() { D.p.met = { bpm: Met.bpm, comp: Met.comp, sub: Met.sub, acento: Met.acento }; salva(false); pintaMet(); }
      M.addEventListener('click', function (ev) { var b = ev.target.closest('[data-m]'); if (b) { metAjusta({ bpm: Met.bpm + (+b.getAttribute('data-m')) }); guarda(); } });
      $('#tt-faixa').addEventListener('input', function () { metAjusta({ bpm: +this.value }); guarda(); });
      $('#tt-comp').addEventListener('change', function () { metAjusta({ comp: this.value }); guarda(); });
      $('#tt-sub').addEventListener('change', function () { metAjusta({ sub: +this.value }); guarda(); });
      $('#tt-acento').addEventListener('change', function () { metAjusta({ acento: this.checked }); guarda(); });
      $('#tt-mgo').addEventListener('click', function () { metLiga(!Met.on); });
      $('#tt-tap').addEventListener('click', function () {
        var agora = performance.now();
        if (toques.length && agora - toques[toques.length - 1] > 2000) toques = [];
        toques.push(agora); if (toques.length > 6) toques.shift();
        if (toques.length >= 2) { metAjusta({ bpm: 60000 / ((toques[toques.length - 1] - toques[0]) / (toques.length - 1)) }); guarda(); }
      });
      pintaMet();
    }
    Met.ouve.push(function (tempo, forte) {
      $$('.tt-pulso').forEach(function (p) { p.classList.remove('on'); if (tempo >= 0) { void p.offsetWidth; p.classList.add('on'); } });
      $$('#tt-luz i').forEach(function (i, k) { i.classList.toggle('on', k === tempo); });
    });
    function pintaMet() {
      $$('[data-a="met"]').forEach(function (b) { b.setAttribute('aria-pressed', String(Met.on)); });
      if (!$('#tt-bpm')) return;
      $('#tt-bpm').textContent = Met.bpm; $('#tt-faixa').value = Met.bpm; $('#tt-anda').textContent = andamento(Met.bpm);
      $('#tt-comp').value = Met.comp; $('#tt-sub').value = String(Met.sub);
      var n = COMPS[Met.comp][0], luz = $('#tt-luz');
      if (luz.children.length !== n) luz.innerHTML = new Array(n + 1).join('<i></i>');
      var go = $('#tt-mgo'); go.innerHTML = ic(Met.on ? 'pausa' : 'toca') + '<span>' + esc(Met.on ? t('Parar') : t('Começar')) + '</span>'; go.classList.toggle('mic', Met.on); go.classList.toggle('go', !Met.on);
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== ' ' || (ev.target.closest && ev.target.closest('button,select,input'))) return;
      ev.preventDefault(); metLiga(!Met.on);
    });
    telaMet();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia); else inicia();
})();
