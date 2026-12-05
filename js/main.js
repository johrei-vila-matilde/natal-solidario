/* ==========================================================================
   Campanha Solidária de Natal — comportamento da página
   ========================================================================== */
(function () {
  "use strict";

  var CFG = window.CAMPANHA_CONFIG || {};
  var form = document.getElementById("form-doacao");
  if (!form) return;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var MAX_ITENS = 15;
  var itensBox = $("#itens");
  var tpl = $("#tpl-item");
  var btnAdd = $("#btn-add");
  var btnSubmit = $("#btn-submit");
  var statusBox = $("#form-status");
  var successBox = $("#success");
  var rowSeq = 0;
  var OUTROS_RE = /^Outros\b/;
  var DESC_RE = /^[\p{L}\p{N}][\p{L}\p{N} ,.'’\-\/()+&%ºª]{2,59}$/u;
  var EXEMPLO = {};
  (CFG.CATALOGO || []).forEach(function (g) {
    g.itens.forEach(function (it) { if (OUTROS_RE.test(it)) EXEMPLO[it] = g.exemploOutros || ""; });
  });
  var pendingRequestId = null; // reutilizado em reenvios para o servidor ignorar duplicatas

  /* ---------------- Vínculo (radios) ---------------- */
  (function buildRadios() {
    var box = $("#radios-vinculo");
    (CFG.VINCULOS || []).forEach(function (v, i) {
      var id = "vinculo-" + i;
      var label = document.createElement("label");
      label.className = "radio-card";
      label.innerHTML =
        '<input type="radio" name="vinculo" id="' + id + '" value="' + esc(v) + '">' +
        '<span class="radio-card__box"><span class="radio-card__dot"></span>' +
        '<span class="radio-card__text">' + esc(v) + "</span></span>";
      box.appendChild(label);
    });
  })();

  /* ---------------- Linhas de item ---------------- */
  function addRow() {
    if ($$("[data-row]", itensBox).length >= MAX_ITENS) return null;
    var node = tpl.content.firstElementChild.cloneNode(true);
    rowSeq += 1;

    // ids únicos + associação label/controle
    ["item", "qtd", "unidade", "outro"].forEach(function (key) {
      var control = $('[data-id="' + key + '"]', node);
      var label = $('[data-for="' + key + '"]', node);
      var id = key + "-" + rowSeq;
      control.id = id;
      if (label) label.setAttribute("for", id);
    });
    $$("[data-err]", node).forEach(function (p, i) {
      var key = p.closest("[data-field]").getAttribute("data-field");
      p.id = "err-" + key + "-" + rowSeq;
      var c = $('[data-id="' + key + '"]', node);
      if (c) c.setAttribute("aria-describedby", p.id);
    });

    // opções
    var sel = $('[data-id="item"]', node);
    sel.innerHTML = '<option value="" disabled selected>Selecione o item</option>';
    (CFG.CATALOGO || []).forEach(function (grp) {
      var og = document.createElement("optgroup");
      og.label = grp.categoria;
      grp.itens.forEach(function (it) {
        var o = document.createElement("option");
        o.value = it; o.textContent = it; og.appendChild(o);
      });
      sel.appendChild(og);
    });
    var un = $('[data-id="unidade"]', node);
    (CFG.UNIDADES || []).forEach(function (u, i) {
      var o = document.createElement("option");
      o.value = u; o.textContent = u; if (i === 0) o.selected = true; un.appendChild(o);
    });

    itensBox.appendChild(node);
    renumber();
    return node;
  }

  function renumber() {
    var rows = $$("[data-row]", itensBox);
    rows.forEach(function (row, i) {
      var head = $(".item-row__head", row);
      head.hidden = rows.length === 1;
      $("[data-n]", row).textContent = i + 1;
    });
    btnAdd.disabled = rows.length >= MAX_ITENS;
    btnAdd.style.opacity = btnAdd.disabled ? ".55" : "";
  }

  btnAdd.addEventListener("click", function () {
    var row = addRow();
    if (row) {
      var sel = $('[data-id="item"]', row);
      sel.focus({ preventScroll: false });
    }
  });

  function toggleOutro(row) {
    var sel = $('[data-id="item"]', row);
    var field = $('[data-field="outro"]', row);
    var inp = $('[data-id="outro"]', row);
    if (OUTROS_RE.test(sel.value)) {
      var ex = EXEMPLO[sel.value];
      inp.placeholder = ex ? "Ex.: " + ex : "Descreva o que você vai doar";
      var wasHidden = field.hidden;
      field.hidden = false;
      if (wasHidden) inp.focus();
    } else {
      field.hidden = true;
      inp.value = "";
      setError(field, "");
    }
  }

  itensBox.addEventListener("change", function (e) {
    if (e.target.matches('[data-id="item"]')) toggleOutro(e.target.closest("[data-row]"));
  });

  itensBox.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove]");
    if (!btn) return;
    var row = btn.closest("[data-row]");
    if (row && $$("[data-row]", itensBox).length > 1) {
      row.remove();
      renumber();
    }
  });

  /* ---------------- Máscaras / filtros ---------------- */
  function onlyDigits(s) { return String(s || "").replace(/\D+/g, ""); }

  $("#telefone").addEventListener("input", function () {
    var d = onlyDigits(this.value).slice(0, 11);
    var out = d;
    if (d.length > 10) out = "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
    else if (d.length > 6) out = "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    else if (d.length > 2) out = "(" + d.slice(0, 2) + ") " + d.slice(2);
    else if (d.length > 0) out = "(" + d;
    this.value = out;
  });

  $("#idade").addEventListener("input", function () { this.value = onlyDigits(this.value).slice(0, 3); });
  itensBox.addEventListener("input", function (e) {
    if (e.target.matches('[data-id="qtd"]')) e.target.value = onlyDigits(e.target.value).slice(0, 4);
  });

  /* ---------------- Validação ---------------- */
  function setError(fieldEl, msg) {
    if (!fieldEl) return;
    var p = $(".err", fieldEl);
    if (msg) { fieldEl.classList.add("field--error"); if (p) p.textContent = msg; }
    else { fieldEl.classList.remove("field--error"); if (p) p.textContent = ""; }
  }

  function clearErrors() {
    $$(".field--error", form).forEach(function (f) { setError(f, ""); });
    hideStatus();
  }

  function cleanName(s) { return String(s || "").replace(/\s+/g, " ").trim(); }

  function collect() {
    var rows = $$("[data-row]", itensBox).map(function (row) {
      return {
        el: row,
        item: $('[data-id="item"]', row).value,
        outro: cleanName($('[data-id="outro"]', row).value),
        qtd: $('[data-id="qtd"]', row).value,
        unidade: $('[data-id="unidade"]', row).value
      };
    });
    var vinc = $('input[name="vinculo"]:checked', form);
    return {
      nome: cleanName($("#nome").value),
      idade: $("#idade").value.trim(),
      vinculo: vinc ? vinc.value : "",
      telefone: $("#telefone").value.trim(),
      rows: rows
    };
  }

  function validate(d) {
    var firstBad = null;
    function bad(fieldEl, msg, focusEl) {
      setError(fieldEl, msg);
      if (!firstBad) firstBad = focusEl || $("input,select", fieldEl) || fieldEl;
    }

    if (d.nome.length < 3) bad($('[data-field="nome"]'), "Informe seu nome completo.", $("#nome"));
    else if (!/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' .\-]{2,99}$/.test(d.nome)) bad($('[data-field="nome"]'), "Use apenas letras no nome.", $("#nome"));

    var idade = parseInt(d.idade, 10);
    if (!d.idade) bad($('[data-field="idade"]'), "Informe a idade.", $("#idade"));
    else if (!(idade >= 1 && idade <= 120)) bad($('[data-field="idade"]'), "Idade inválida.", $("#idade"));

    if (!d.vinculo) bad($('[data-field="vinculo"]'), "Escolha uma opção.", $('input[name="vinculo"]'));

    if (d.telefone) {
      var dig = onlyDigits(d.telefone);
      if (dig.length < 10 || dig.length > 11) bad($('[data-field="telefone"]'), "Telefone incompleto. Use DDD + número.", $("#telefone"));
    }

    d.rows.forEach(function (r) {
      var fItem = $('[data-field="item"]', r.el), fQtd = $('[data-field="qtd"]', r.el);
      if (!r.item) bad(fItem, "Selecione o item.", $('[data-id="item"]', r.el));
      else if (OUTROS_RE.test(r.item)) {
        var fOutro = $('[data-field="outro"]', r.el), inpOutro = $('[data-id="outro"]', r.el);
        if (r.outro.length < 3) bad(fOutro, "Descreva o item (mínimo 3 letras).", inpOutro);
        else if (!DESC_RE.test(r.outro)) bad(fOutro, "Use só letras, números e pontuação simples.", inpOutro);
      }
      var q = parseInt(r.qtd, 10);
      if (!r.qtd) bad(fQtd, "Informe a quantidade.", $('[data-id="qtd"]', r.el));
      else if (!(q >= 1 && q <= 9999)) bad(fQtd, "Quantidade inválida.", $('[data-id="qtd"]', r.el));
    });

    if (firstBad) {
      firstBad.scrollIntoView({ block: "center", behavior: "smooth" });
      try { firstBad.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
    return !firstBad;
  }

  // limpa o erro assim que a pessoa corrige
  form.addEventListener("input", function (e) { var f = e.target.closest(".field"); if (f) setError(f, ""); });
  form.addEventListener("change", function (e) { var f = e.target.closest(".field"); if (f) setError(f, ""); });

  /* ---------------- Envio ---------------- */
  function showStatus(msg) { statusBox.textContent = msg; statusBox.hidden = false; }
  function hideStatus() { statusBox.hidden = true; statusBox.textContent = ""; }

  function setLoading(on) {
    btnSubmit.disabled = on;
    btnSubmit.classList.toggle("is-loading", on);
    $(".btn__label", btnSubmit).textContent = on ? "Enviando…" : "Registrar doação";
  }

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function post(payload) {
    var demo = /[?&]demo=1\b/.test(location.search);
    if (demo) {
      return new Promise(function (res) {
        setTimeout(function () { res({ ok: true, protocolo: "DEMO-" + Date.now().toString(36).toUpperCase().slice(-6) }); }, 700);
      });
    }
    if (!CFG.APPS_SCRIPT_URL) {
      return Promise.reject(new Error("O envio ainda não foi configurado. Avise a organização da campanha."));
    }
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 25000) : null;
    return fetch(CFG.APPS_SCRIPT_URL, {
      method: "POST",
      // text/plain evita o "preflight" CORS, que o Apps Script não responde
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json();
    }).then(function (j) {
      if (timer) clearTimeout(timer);
      return j;
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (btnSubmit.disabled) return;
    clearErrors();

    var d = collect();
    if (!validate(d)) return;

    if (!pendingRequestId) pendingRequestId = newId();

    var payload = {
      requestId: pendingRequestId,
      website: $('input[name="website"]', form).value, // honeypot
      nome: d.nome,
      idade: parseInt(d.idade, 10),
      vinculo: d.vinculo,
      telefone: d.telefone,
      itens: d.rows.map(function (r) {
        return { item: r.item, descricao: OUTROS_RE.test(r.item) ? r.outro : "", quantidade: parseInt(r.qtd, 10), unidade: r.unidade };
      })
    };

    setLoading(true);
    post(payload).then(function (res) {
      if (res && res.ok) {
        showSuccess(payload, res.protocolo || res.id);
        pendingRequestId = null;
      } else {
        showStatus((res && res.error) || "Não foi possível registrar. Tente novamente.");
      }
    }).catch(function (err) {
      var offline = err && (err.name === "AbortError" || err.name === "TypeError");
      showStatus(offline
        ? "Não conseguimos confirmar o envio. Verifique sua conexão e toque em “Registrar doação” de novo — não há risco de duplicar."
        : (err && err.message) || "Erro inesperado. Tente novamente.");
    }).then(function () { setLoading(false); });
  });

  /* ---------------- Sucesso ---------------- */
  function showSuccess(payload, proto) {
    var first = payload.nome.split(" ")[0];
    $("#success-title").textContent = "Obrigado, " + first + "!";
    var ul = $("#success-list");
    ul.innerHTML = "";
    payload.itens.forEach(function (it) {
      var li = document.createElement("li");
      li.innerHTML = "<span>" + esc(it.descricao ? capFirst(it.descricao) : it.item) + "</span><b>" + it.quantidade + " " + esc(it.unidade.toLowerCase()) + "</b>";
      ul.appendChild(li);
    });
    $("#success-proto").textContent = proto || "—";
    form.hidden = true;
    successBox.hidden = false;
    successBox.focus({ preventScroll: true });
    $("#registrar").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  $("#btn-again").addEventListener("click", function () {
    form.reset();
    itensBox.innerHTML = "";
    addRow();
    clearErrors();
    successBox.hidden = true;
    form.hidden = false;
    $("#nome").focus();
  });

  /* ---------------- Menu: destaque da seção atual ---------------- */
  (function navSpy() {
    var links = $$(".nav a[data-nav]");
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("data-nav")] = a; });
    if (!("IntersectionObserver" in window)) return;
    var current = "inicio";
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) current = en.target.id; });
      links.forEach(function (a) { a.classList.toggle("is-active", a === map[current]); });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    ["inicio", "o-que-doar", "registrar"].forEach(function (id) {
      var el = document.getElementById(id); if (el) io.observe(el);
    });
  })();

  /* ---------------- util ---------------- */
  // mesma regra do servidor: primeira letra maiúscula (é como fica gravado na planilha)
  function capFirst(s) { return s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  addRow();
})();
