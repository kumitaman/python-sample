/* Python徹底入門 新構成プロトタイプ 共通スクリプト
   役割: パネル切替 / Canvasステップ再生 / 読み上げ(Web Speech) / クイズ / Skulpt実行
   レッスン固有データは各HTML内の window.LESSON に置く */
(function () {
  "use strict";
  var L = window.LESSON || {};
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- パネル切替 ----------
     通常幅: 1パネルだけ表示してタブで切り替える
     広い画面(1900px以上): 全パネルを横に並べ、タブはそのパネルへの移動ボタンになる */
  var panels = ["explain", "flow", "practice", "quiz", "deep"];
  var wideMq = window.matchMedia("(min-width: 1900px)");
  function showPanel(name) {
    var wrap = $("panels");
    panels.forEach(function (p) {
      var el = $("panel-" + p);
      if (!el) return;
      if (wideMq.matches) {
        el.style.display = "flex";
      } else {
        el.style.display = (p === name) ? "flex" : "none";
      }
      var btn = $("tab-" + p);
      if (btn) btn.classList.toggle("on", p === name);
    });
    if (wideMq.matches && wrap) {
      var target = $("panel-" + name);
      if (target) wrap.scrollTo({ left: target.offsetLeft - wrap.offsetLeft - 12, behavior: "smooth" });
    }
  }
  panels.forEach(function (p) {
    var btn = $("tab-" + p);
    if (btn) btn.addEventListener("click", function () { showPanel(p); });
  });
  if (wideMq.addEventListener) wideMq.addEventListener("change", function () { showPanel("explain"); });
  showPanel("explain");

  /* ---------- パネルの配置カスタマイズ（広い画面） ----------
     見出しの ⠿ をドラッグで並び替え、右端のドラッグで幅変更。配置は保存される */
  var LAYOUT_KEY = "py-layout-v1";
  function loadLayout() {
    try { return JSON.parse(localStorage.getItem(LAYOUT_KEY) || "{}"); } catch (e) { return {}; }
  }
  function saveLayout() {
    var wrap = $("panels");
    if (!wrap) return;
    var data = { order: [], widths: {}, heights: {} };
    wrap.querySelectorAll(".panel").forEach(function (el) {
      data.order.push(el.id);
      if (el.style.flexBasis) data.widths[el.id] = el.style.flexBasis;
      if (el.style.height) data.heights[el.id] = el.style.height;
    });
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(data)); } catch (e) {}
  }
  function applyLayout() {
    var wrap = $("panels");
    if (!wrap) return;
    var data = loadLayout();
    (data.order || []).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.parentNode === wrap) wrap.appendChild(el);
    });
    Object.keys(data.widths || {}).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.style.flexBasis = data.widths[id]; el.style.flexGrow = "0"; }
    });
    Object.keys(data.heights || {}).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.height = data.heights[id];
    });
  }
  function initLayoutCustomize() {
    var wrap = $("panels");
    if (!wrap) return;
    applyLayout();
    wrap.querySelectorAll(".panel").forEach(function (panel) { setupPanel(panel); });
    /* ---------- パネルの複製（同じ内容の窓を増やす） ---------- */
    var copySeq = 0;
    function duplicatePanel(src) {
      var clone = src.cloneNode(true);
      copySeq += 1;
      clone.id = src.id + "-copy" + copySeq;
      clone.querySelectorAll("[id]").forEach(function (el) { el.id = el.id + "-c" + copySeq; });
      var srcBody = src.querySelector(".body");
      src.parentNode.insertBefore(clone, src.nextSibling);
      var cloneBody = clone.querySelector(".body");
      if (srcBody && cloneBody) cloneBody.scrollTop = srcBody.scrollTop;
      setupPanel(clone);
      var h2 = clone.querySelector("h2");
      if (h2) {
        var closeBtn = document.createElement("button");
        closeBtn.className = "mini-btn close-copy";
        closeBtn.textContent = "✕ 閉じる";
        closeBtn.addEventListener("click", function () { clone.remove(); });
        h2.appendChild(closeBtn);
      }
      if (wideMq.matches) clone.style.display = "flex";
    }
    function setupPanel(panel) {
      var h2 = panel.querySelector("h2");
      if (h2) {
        var handle = document.createElement("span");
        handle.className = "drag-handle";
        handle.textContent = "⠿";
        handle.title = "ドラッグで並び替え";
        h2.insertBefore(handle, h2.firstChild);
        var dupBtn = document.createElement("button");
        dupBtn.className = "mini-btn dup-btn";
        dupBtn.textContent = "＋ 複製";
        dupBtn.title = "このパネルの窓をもう1つ作る";
        dupBtn.addEventListener("click", function () { duplicatePanel(panel); });
        h2.appendChild(dupBtn);
        handle.addEventListener("pointerdown", function (ev) {
          if (!wideMq.matches) return;
          ev.preventDefault();
          panel.classList.add("dragging");
          function onMove(e) {
            /* 縦横タイル対応: 行(段)をまたいだ並び替え */
            var siblings = Array.prototype.slice.call(wrap.querySelectorAll(".panel:not(.dragging)"));
            var after = null;
            for (var i = 0; i < siblings.length; i++) {
              var r = siblings[i].getBoundingClientRect();
              var cy = r.top + r.height / 2, cx = r.left + r.width / 2;
              if (e.clientY < cy - r.height / 4 || (Math.abs(e.clientY - cy) <= r.height / 2 && e.clientX < cx)) { after = siblings[i]; break; }
            }
            if (after) wrap.insertBefore(panel, after); else wrap.appendChild(panel);
          }
          function onUp() {
            panel.classList.remove("dragging");
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            saveLayout();
          }
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        });
      }
      var rz = document.createElement("div");
      rz.className = "resize-handle";
      rz.title = "ドラッグで幅を変更";
      panel.appendChild(rz);
      rz.addEventListener("pointerdown", function (ev) {
        if (!wideMq.matches) return;
        ev.preventDefault();
        var startX = ev.clientX;
        var startW = panel.getBoundingClientRect().width;
        function onMove(e) {
          var w = Math.max(300, Math.min(900, startW + (e.clientX - startX)));
          panel.style.flexBasis = w + "px";
          panel.style.flexGrow = "0";
        }
        function onUp() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          saveLayout();
        }
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      var rzb = document.createElement("div");
      rzb.className = "resize-handle-b";
      rzb.title = "ドラッグで高さを変更";
      panel.appendChild(rzb);
      rzb.addEventListener("pointerdown", function (ev) {
        if (!wideMq.matches) return;
        ev.preventDefault();
        var startY = ev.clientY;
        var startH = panel.getBoundingClientRect().height;
        var maxH = wrap.getBoundingClientRect().height;
        function onMove(e) {
          var h = Math.max(180, Math.min(maxH, startH + (e.clientY - startY)));
          panel.style.height = h + "px";
        }
        function onUp() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          saveLayout();
        }
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
    }
    var reset = $("btn-layout-reset");
    if (reset) reset.addEventListener("click", function () {
      try { localStorage.removeItem(LAYOUT_KEY); } catch (e) {}
      location.reload();
    });
  }
  initLayoutCustomize();

  /* ---------- Canvasステップ ---------- */
  var steps = L.steps || [];
  var idx = 0, timer = null;
  var cv = $("cv"), ctx = cv ? cv.getContext("2d") : null;
  function fitCanvas() {
    if (!cv) return;
    var r = cv.getBoundingClientRect();
    cv.width = Math.max(320, r.width); cv.height = Math.max(240, r.height);
    draw();
  }
  function draw() {
    if (!ctx) return;
    var s = steps[idx] || {};
    var W = cv.width, H = cv.height;
    ctx.fillStyle = "#062a30"; ctx.fillRect(0, 0, W, H);
    /* コード側 */
    ctx.fillStyle = "#9fe8d8"; ctx.font = "bold 20px sans-serif";
    ctx.fillText("プログラム", 24, 40);
    ctx.fillStyle = "#0d3d45"; ctx.fillRect(24, 56, W * 0.52, 64);
    ctx.strokeStyle = "#2b6f79"; ctx.strokeRect(24, 56, W * 0.52, 64);
    ctx.font = "22px Consolas, monospace"; ctx.fillStyle = "#e8f6ff";
    ctx.fillText(s.code || L.code || "", 40, 96);
    if (s.focus) {
      ctx.fillStyle = "rgba(255,217,77,.9)"; ctx.font = "15px sans-serif";
      ctx.fillText("▲ " + s.focus, 40, 148);
    }
    /* コンソール側 */
    var cx = W * 0.60;
    ctx.fillStyle = "#9fe8d8"; ctx.font = "bold 20px sans-serif";
    ctx.fillText("画面（コンソール）", cx, 40);
    ctx.fillStyle = "#000"; ctx.fillRect(cx, 56, W * 0.36, 120);
    ctx.strokeStyle = "#2b6f79"; ctx.strokeRect(cx, 56, W * 0.36, 120);
    if (s.bubble) {
      ctx.fillStyle = "#7dffb0"; ctx.font = "26px Consolas, monospace";
      ctx.fillText(s.bubble, cx + 16, 126);
    } else {
      ctx.fillStyle = "#456"; ctx.font = "15px sans-serif";
      ctx.fillText("（まだ何も出ていない）", cx + 16, 126);
    }
    var note = $("stepnote");
    if (note) note.textContent = "ステップ " + (idx + 1) + "/" + steps.length + "：" + (s.note || "");
    var prev = $("btn-prev"), next = $("btn-next");
    if (prev) prev.disabled = idx <= 0;
    if (next) next.disabled = idx >= steps.length - 1;
    /* コードバーのハイライト */
    var bar = $("codebar");
    if (bar && L.tokens) {
      bar.innerHTML = L.tokens.map(function (t, i) {
        var on = (s.hl || []).indexOf(i) >= 0;
        return '<span class="tk' + (on ? " on" : "") + '">' + t + "</span>";
      }).join("");
    }
  }
  function go(n) { idx = Math.max(0, Math.min(steps.length - 1, n)); draw(); }
  if ($("btn-next")) $("btn-next").addEventListener("click", function () { go(idx + 1); });
  if ($("btn-prev")) $("btn-prev").addEventListener("click", function () { go(idx - 1); });
  if ($("btn-play")) $("btn-play").addEventListener("click", function () {
    if (timer) { clearInterval(timer); timer = null; this.textContent = "▶ 再生"; return; }
    this.textContent = "⏸ 止める";
    timer = setInterval(function () {
      if (idx >= steps.length - 1) { clearInterval(timer); timer = null; var b = $("btn-play"); if (b) b.textContent = "▶ 再生"; return; }
      go(idx + 1);
    }, 1600);
  });
  window.addEventListener("resize", fitCanvas);

  /* ---------- 読み上げ (Web Speech API) ---------- */
  var speaking = false;
  function speakText() {
    var btn = $("btn-tts");
    if (speaking) { speechSynthesis.cancel(); speaking = false; if (btn) btn.textContent = "🔊 読み上げ"; return; }
    var panel = $("panel-explain");
    if (!panel) return;
    /* 読み上げ専用テキストがあればそれを使う（表示用とは分ける：研究の原則） */
    var text = L.speechText || panel.innerText.replace(/\s+/g, " ").trim();
    if (!text) return;
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    var sel = $("tts-rate");
    u.rate = sel ? parseFloat(sel.value) : 1.0;
    var voices = speechSynthesis.getVoices();
    for (var i = 0; i < voices.length; i++) { if (voices[i].lang && voices[i].lang.indexOf("ja") === 0) { u.voice = voices[i]; break; } }
    u.onend = function () { speaking = false; if (btn) btn.textContent = "🔊 読み上げ"; };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    speaking = true;
    if (btn) btn.textContent = "⏹ 止める";
  }
  if ($("btn-tts")) $("btn-tts").addEventListener("click", speakText);
  if (window.speechSynthesis) speechSynthesis.getVoices();

  /* ---------- クイズ（委譲方式：複製したパネルでもそのまま動く） ---------- */
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("button[data-opt]") : null;
    if (!b) return;
    var box = b.closest(".quiz-q");
    if (!box) return;
    var q = (L.quiz || [])[parseInt(box.getAttribute("data-q"), 10)];
    if (!q) return;
    var fb = box.querySelector(".fb");
    var correct = parseInt(b.getAttribute("data-opt"), 10) === q.answer;
    box.querySelectorAll("button[data-opt]").forEach(function (x) { x.classList.remove("ok", "ng"); });
    b.classList.add(correct ? "ok" : "ng");
    if (fb) fb.textContent = correct ? ("✅ 正解！ " + q.why) : ("❌ 残念。 " + q.why);
  });

  /* ---------- 練習: Skulpt実行（パネル単位：複製してもそれぞれ動く） ---------- */
  function runSkulpt(box) {
    var out = box.querySelector("pre.out");
    var codeEl = box.querySelector("textarea");
    if (!out || !codeEl) return;
    if (typeof Sk === "undefined") { out.textContent = "実行環境を読み込めませんでした。通信環境を確認してください。"; return; }
    out.textContent = "";
    if (!out.id) out.id = "out-" + Math.random().toString(36).slice(2, 8);
    Sk.pre = out.id;
    Sk.configure({
      output: function (t) { out.textContent += t; },
      read: function (x) {
        if (Sk.builtinFiles && Sk.builtinFiles.files[x]) return Sk.builtinFiles.files[x];
        throw new Error("not found: " + x);
      },
      inputfun: function () { return Promise.resolve(window.prompt("入力してください") || ""); },
      inputfunTakesPrompt: true
    });
    Sk.misceval.asyncToPromise(function () {
      return Sk.importMainWithBody("<stdin>", false, codeEl.value, true);
    }).then(function () {}, function (e) { out.textContent += "\n" + e.toString(); });
  }
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest) return;
    var runBtn = ev.target.closest(".btn-run");
    if (runBtn) { var pb = runBtn.closest(".practice-box"); if (pb) runSkulpt(pb); return; }
    var ansBtn = ev.target.closest(".btn-answer");
    if (ansBtn) {
      var pb2 = ansBtn.closest(".practice-box");
      var codeEl = pb2 ? pb2.querySelector("textarea") : null;
      if (codeEl && L.answerCode) codeEl.value = L.answerCode;
    }
  });

  fitCanvas();
})();
