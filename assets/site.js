/* site.js: rastreio (Pixel, GA4, Google Ads), aviso de cookies (LGPD), WhatsApp e formulário de lead.
   A configuração fica em window.SITE, no topo do index.html. Este arquivo é igual em todos os sites.
   IDs de Pixel, GA4 e Google Ads são públicos por natureza. Nunca coloque token, senha ou chave secreta aqui.
   Modo de conferência: abra a página com ?teste=1 para ver cada evento na tela e em window.__eventos. */
(function () {
  "use strict";
  var C = Object.assign({
    META_PIXEL_ID: "", GA4_ID: "", GOOGLE_ADS_ID: "", ADS_LEAD_LABEL: "", ADS_WHATSAPP_LABEL: "", ADS_TEL_LABEL: "", ADS_PAGEVIEW_LABEL: "",
    WHATSAPP: "", WHATSAPP_MSG: "Olá! Vim pelo site.",
    FORM_ENDPOINT: "", FORM_DESTINO: "planilha", // "planilha", "whatsapp" ou "planilha+whatsapp"
    PRIVACIDADE_URL: "privacidade.html"
  }, window.SITE || {});
  var TESTE = /[?&]teste=1\b/.test(location.search);
  var eventos = (window.__eventos = []);
  var RASTREIO = !!(C.META_PIXEL_ID || C.GA4_ID || C.GOOGLE_ADS_ID);

  function guarda(tipo) {
    return {
      get: function (k) { try { return window[tipo].getItem(k); } catch (_) { return null; } },
      set: function (k, v) { try { window[tipo].setItem(k, v); } catch (_) {} }
    };
  }
  var local = guarda("localStorage"), sessao = guarda("sessionStorage");

  /* ---------- origem da visita (UTM, gclid, fbclid): a primeira da sessão vale ---------- */
  var CHAVES = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid"];
  var q = new URLSearchParams(location.search);
  CHAVES.forEach(function (k) { if (q.get(k) && !sessao.get(k)) sessao.set(k, q.get(k)); });
  function origem() { var o = {}; CHAVES.forEach(function (k) { o[k] = sessao.get(k) || ""; }); return o; }

  /* ---------- registro dos eventos (e painel no modo teste) ---------- */
  var painel;
  function log(nome, dados) {
    eventos.push({ evento: nome, dados: dados || {}, hora: new Date().toISOString() });
    if (!TESTE) return;
    console.log("[site] evento:", nome, dados || "");
    if (!painel) {
      painel = document.createElement("div"); painel.id = "painel-teste";
      painel.setAttribute("aria-live", "polite");
      painel.style.cssText = "position:fixed;left:8px;top:8px;z-index:99999;max-width:260px;font:12px/1.4 system-ui,sans-serif;background:#111;color:#7CFC9A;padding:8px 10px;border-radius:6px;opacity:.92;pointer-events:none";
      painel.textContent = "MODO TESTE";
      document.body.appendChild(painel);
    }
    painel.textContent = "MODO TESTE · último evento: " + nome;
  }

  /* ---------- Google tag: só carrega DEPOIS do "Aceitar" (Sierra, 29/11): nada vai ao Google antes do aceite ---------- */
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  var NEGADO = { ad_storage: "denied", analytics_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
  var PERMITIDO = { ad_storage: "granted", analytics_storage: "denied", ad_user_data: "granted", ad_personalization: "granted" };
  gtag("consent", "default", NEGADO);
  var G_ID = C.GA4_ID || C.GOOGLE_ADS_ID;
  var googleLigado = false;
  function carrega(src) { var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }
  function ligaGoogle() {
    if (googleLigado || !G_ID) return;
    googleLigado = true;
    gtag("consent", "update", PERMITIDO);
    carrega("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(G_ID));
    gtag("js", new Date());
    var url = location.origin + location.pathname; // sem parâmetros: nenhum dado pessoal na URL vai junto
    if (C.GA4_ID) gtag("config", C.GA4_ID, { page_location: url });
    if (C.GOOGLE_ADS_ID) gtag("config", C.GOOGLE_ADS_ID, { url_passthrough: false, page_location: url });
    // conversão "Visualização de página" (padrão Quirk, 01/12/2026): 1 por página aberta, só depois do aceite
    if (C.GOOGLE_ADS_ID && C.ADS_PAGEVIEW_LABEL) gtag("event", "conversion", { send_to: C.GOOGLE_ADS_ID + "/" + C.ADS_PAGEVIEW_LABEL });
  }

  /* ---------- Pixel da Meta: só liga depois do "Aceitar" ---------- */
  var pixelLigado = false;
  function ligaPixel() {
    if (pixelLigado || !C.META_PIXEL_ID) return;
    pixelLigado = true;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    window.fbq("init", C.META_PIXEL_ID);
    window.fbq("track", "PageView");
  }

  /* ---------- eventos de conversão ---------- */
  var MAPA = {
    lead: { ga: "generate_lead", fb: "Lead", ads: C.ADS_LEAD_LABEL },
    whatsapp: { ga: "clique_whatsapp", fb: "Contact", ads: C.ADS_WHATSAPP_LABEL },
    telefone: { ga: "clique_telefone", fb: "Contact", ads: C.ADS_TEL_LABEL }
  };
  function rastrear(tipo, dados) {
    var m = MAPA[tipo] || { ga: tipo };
    dados = dados || {};
    // sem aceite, nada vai ao Google (nem fica na fila para ir depois)
    if (googleLigado) {
      if (C.GA4_ID) gtag("event", m.ga, dados);
      if (m.ads && C.GOOGLE_ADS_ID) gtag("event", "conversion", { send_to: C.GOOGLE_ADS_ID + "/" + m.ads, transport_type: "beacon" });
    }
    if (window.fbq && m.fb) window.fbq("track", m.fb, dados);
    log(m.ga, dados);
  }
  window.rastrear = rastrear;

  /* ---------- aviso de cookies (LGPD) ---------- */
  var ESTILO = "\
.ck{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:560px;margin:0 auto;background:#fff;color:#222;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.25);padding:16px;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}\
.ck p{margin:0 0 12px}.ck a{color:inherit}\
.ck div{display:flex;gap:8px;flex-wrap:wrap}\
.ck button{flex:1 1 140px;min-height:44px;border-radius:8px;font:600 15px system-ui,sans-serif;cursor:pointer;border:1px solid #222;background:#fff;color:#222}\
.ck button.sim{background:#222;color:#fff}\
.ck button:focus-visible,.zap-flutuante:focus-visible{outline:3px solid #2563eb;outline-offset:2px}";
  function avisoCookies() {
    if (document.getElementById("ck")) return;
    var st = document.createElement("style"); st.textContent = ESTILO; document.head.appendChild(st);
    var d = document.createElement("div");
    d.className = "ck"; d.id = "ck"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Aviso de cookies");
    d.innerHTML = '<p>Usamos cookies para medir as visitas e melhorar nossos anúncios. Você escolhe. Mesmo sem aceitar, contamos a visita em uma soma, sem saber quem é você. Saiba mais na <a href="' + C.PRIVACIDADE_URL + '">Política de privacidade</a>.</p>' +
      '<p style="padding:10px 12px;border-radius:8px;background:#eef3fb;border:1px solid #c9d8f0"><b>Localização:</b> com o seu aceite, também usamos a sua localização aproximada, apenas o bairro, para entender de onde vêm as visitas. Não guardamos o ponto exato. Se o seu aparelho pedir permissão, você pode negar.</p>' +
      '<div><button type="button" class="nao">Só os necessários</button><button type="button" class="sim">Aceitar</button></div>';
    d.querySelector(".sim").onclick = function () { consentir(true); };
    d.querySelector(".nao").onclick = function () { consentir(false); };
    document.body.appendChild(d);
  }
  /* Pixel Quirk (rastreamento próprio): segue a mesma escolha do aviso de cookies */
  function quirk(sim) {
    var tenta = function () {
      if (!window.QuirkPixel) return false;
      if (local.get("qk_consent") !== (sim ? "sim" : "nao")) window.QuirkPixel.consentir(sim);
      if (sim && window.QuirkPixel.bairro) window.QuirkPixel.bairro();
      return true;
    };
    if (!tenta()) { var n = 0, t = setInterval(function () { if (tenta() || ++n > 40) clearInterval(t); }, 250); }
  }
  function consentir(sim) {
    local.set("cookies", sim ? "sim" : "nao");
    local.set("cookies_v", "2026-12-07"); // aviso com a localização (bairro): quem aceitou o texto antigo é perguntado de novo
    try { if (sim) localStorage.setItem("qk_geo_ok", "1"); else localStorage.removeItem("qk_geo_ok"); } catch (e) {}
    quirk(sim);
    if (sim) { ligaGoogle(); ligaPixel(); } else if (googleLigado) gtag("consent", "update", NEGADO);
    var d = document.getElementById("ck"); if (d) d.remove();
    log("consentimento", { aceitou: sim });
  }

  /* ---------- WhatsApp ---------- */
  function linkZap(msg) { return "https://wa.me/" + String(C.WHATSAPP).replace(/\D/g, "") + "?text=" + encodeURIComponent(msg || C.WHATSAPP_MSG); }
  function prepararZap() {
    document.querySelectorAll("[data-whatsapp]").forEach(function (a) {
      if (!C.WHATSAPP) return;
      a.href = linkZap(a.getAttribute("data-whatsapp") || C.WHATSAPP_MSG);
      a.target = "_blank"; a.rel = "noopener";
      // o nome do botão para o Pixel Quirk (data-qk-evento) é posto pelo imoveis.js, com a página junto
    });
    document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
      if (!a.hasAttribute("data-qk-evento")) a.setAttribute("data-qk-evento", "telefone_" + (a.getAttribute("data-local") || "link"));
    });
  }
  /* Um ouvinte só, para TODO link de WhatsApp (com data-whatsapp ou wa.me/api.whatsapp) e todo tel:.
     Uma conversão por clique; não segura a navegação (o link abre na hora, a etiqueta manda em segundo plano). */
  var ZAP_RE = /^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//i;
  function cliqueContato(e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    var tipo = (a.hasAttribute("data-whatsapp") || ZAP_RE.test(a.href)) ? "whatsapp" : /^tel:/i.test(href) ? "telefone" : null;
    if (!tipo) return;
    rastrear(tipo, { local: a.getAttribute("data-local") || "" });
    if (TESTE) { e.preventDefault(); log(tipo === "whatsapp" ? "abriria_whatsapp" : "abriria_ligacao", { url: a.href }); }
  }

  /* ---------- formulário de lead ---------- */
  function mascaraTel(i) {
    i.addEventListener("input", function () {
      var d = i.value.replace(/\D/g, "").slice(0, 11);
      i.value = d.length > 6 ? "(" + d.slice(0, 2) + ") " + d.slice(2, d.length - 4) + "-" + d.slice(-4)
              : d.length > 2 ? "(" + d.slice(0, 2) + ") " + d.slice(2) : d;
    });
  }
  function erroCampo(form, campo, msg) {
    var e = form.querySelector("[data-erro]");
    if (e) e.textContent = msg;
    if (campo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); }
    log("erro_formulario", { campo: campo ? campo.name : "", msg: msg });
    return false;
  }
  function validar(form) {
    form.querySelectorAll("[aria-invalid]").forEach(function (c) { c.removeAttribute("aria-invalid"); });
    var campos = form.querySelectorAll("input,select,textarea");
    for (var i = 0; i < campos.length; i++) {
      var c = campos[i];
      if (c.name === "website") continue;
      var v = (c.type === "checkbox") ? c.checked : c.value.trim();
      if (c.required && !v) return erroCampo(form, c, c.getAttribute("data-msg") || "Preencha: " + (c.labels && c.labels[0] ? c.labels[0].textContent.replace(/\s+/g, " ").trim() : c.name) + ".");
      if (c.type === "tel" && v && c.value.replace(/\D/g, "").length < 10) return erroCampo(form, c, "Confira o WhatsApp com DDD.");
      if (c.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return erroCampo(form, c, "Confira o e-mail.");
    }
    var e = form.querySelector("[data-erro]"); if (e) e.textContent = "";
    return true;
  }
  function prepararForms() {
    document.querySelectorAll("form[data-lead]").forEach(function (form) {
      form.setAttribute("novalidate", "");
      form.querySelectorAll('input[type="tel"]').forEach(mascaraTel);
      numeroComecado(form);
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var hp = form.querySelector('[name="website"]');
        if (hp && hp.value) return; // robô de spam
        if (!validar(form)) return;
        var dados = {};
        new FormData(form).forEach(function (v, k) { if (k !== "website") dados[k] = String(v); });
        Object.assign(dados, origem(), { formulario: form.getAttribute("data-lead"), pagina: location.href.split("?")[0], data: new Date().toLocaleString("pt-BR") });

        var destino = C.FORM_DESTINO;
        if (!C.FORM_ENDPOINT && destino.indexOf("whatsapp") < 0) destino = "whatsapp"; // sem planilha, o lead não se perde: vai pro WhatsApp
        if (!C.WHATSAPP && destino.indexOf("whatsapp") >= 0) destino = destino.replace(/\+?whatsapp/, "");

        if (destino.indexOf("whatsapp") >= 0) {
          var linhas = Object.keys(dados).filter(function (k) { return ["nome", "whatsapp", "email", "interesse", "mensagem", "bairro", "cidade"].indexOf(k) >= 0 && dados[k]; })
            .map(function (k) { return k.charAt(0).toUpperCase() + k.slice(1) + ": " + dados[k]; });
          var url = linkZap((form.getAttribute("data-whatsapp-intro") || "Olá! Preenchi o formulário do site.") + "\n" + linhas.join("\n"));
          if (TESTE) log("abriria_whatsapp", { url: url }); else window.open(url, "_blank", "noopener");
        }
        if (destino.indexOf("planilha") >= 0 && C.FORM_ENDPOINT) {
          var corpo = new URLSearchParams(dados);
          if (TESTE) log("enviaria_planilha", { campos: Object.keys(dados).join(",") });
          else fetch(C.FORM_ENDPOINT, { method: "POST", mode: "no-cors", body: corpo }).catch(function () {});
        }
        rastrear("lead", { formulario: dados.formulario });

        var b = form.querySelector('[type="submit"]'); if (b) b.disabled = true;
        var ok = document.getElementById(form.getAttribute("data-ok") || "");
        if (ok) {
          form.hidden = true; form.style.display = "none"; ok.hidden = false; ok.style.display = "";
          var n = ok.querySelector("[data-nome]"); if (n && dados.nome) n.textContent = dados.nome.split(" ")[0];
          ok.setAttribute("tabindex", "-1"); ok.focus();
        }
      });
    });
  }

  /* ---------- número de quem começa e não envia (Phill 27/12; textos: Sierra e Genebra) ----------
     Só o campo WhatsApp, só completo e só depois que a pessoa sai do campo. Vai uma vez, quando ela sai da página ou fica 90 s sem enviar. */
  function numeroComecado(form) {
    var campo = form.querySelector('input[name="whatsapp"]'), pronto = "", mandou = false, relogio;
    if (!campo) return;
    var p = document.createElement("p");
    p.id = campo.id + "-aviso"; p.textContent = "Se você não terminar, podemos te chamar neste número para ajudar.";
    p.style.cssText = "margin:6px 0 0;font-size:13px;line-height:1.4;opacity:.8";
    campo.insertAdjacentElement("afterend", p); campo.setAttribute("aria-describedby", p.id);
    function manda(saindo) {
      if (mandou || TESTE || !pronto || form.hidden || !window.QuirkPixel || !window.QuirkPixel.numero) return;
      mandou = window.QuirkPixel.numero(pronto, "form_comecado", saindo); clearTimeout(relogio);
    }
    campo.addEventListener("blur", function () {
      var d = campo.value.replace(/\D/g, ""); pronto = /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(d) ? d : "";
      clearTimeout(relogio); if (pronto) relogio = setTimeout(function () { manda(false); }, 90000);
    });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") manda(true); });
    window.addEventListener("pagehide", function () { manda(true); });
  }
  /* ---------- pedidos de número dentro da página, sem janela (Phill 27/12) ----------
     tipo: isca_fotos_preco (página de imóvel), isca_opcoes (página inicial), volta_whatsapp (clicou no WhatsApp e voltou ao site) */
  function caixaNumero(c) {
    var f = document.createElement("form"), id = c.id; f.setAttribute("novalidate", ""); f.setAttribute("data-qk-fora", ""); f.className = c.classe;
    f.innerHTML = (c.botao ? '<button type="button" class="btn btn-ouro" data-abrir>' + c.botao + '</button>' : '') +
      '<div data-campo' + (c.botao ? ' hidden' : '') + '><label for="' + id + '-zap" style="display:block;font-weight:600;margin-bottom:6px">' + (c.rotulo || "Seu WhatsApp") + '</label><div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<input id="' + id + '-zap" name="whatsapp" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(00) 00000-0000" aria-describedby="' + id + '-nota" style="flex:1 1 170px;min-width:0;min-height:48px;padding:10px 12px;border:1px solid #b9c2cc;border-radius:10px;font:inherit;font-size:16px;color:#14212b;background:#fff">' +
      '<button type="submit" class="btn btn-ouro">Enviar</button></div><p data-aviso role="alert" style="margin:6px 0 0;color:' + (c.escuro ? "#ffc9c2" : "#b42318") + ';font-size:14px"></p>' +
      '<p id="' + id + '-nota" style="margin:6px 0 0;font-size:13px;line-height:1.4;opacity:.85">Ao enviar, você aceita receber esta mensagem da Ana. Para parar, é só responder SAIR.</p></div>' +
      '<p data-pronto hidden tabindex="-1" style="font-weight:600;margin:0">' + c.pronto + '</p>';
    var q1 = function (s) { return f.querySelector(s); }, campo = q1("#" + id + "-zap"), aviso = q1("[data-aviso]"), env = q1('[type="submit"]');
    mascaraTel(campo);
    if (c.botao) q1("[data-abrir]").onclick = function () { this.hidden = true; this.style.display = "none"; q1("[data-campo]").hidden = false; campo.focus(); };
    f.addEventListener("submit", function (e) {
      e.preventDefault(); aviso.textContent = "";
      var d = campo.value.replace(/\D/g, "");
      if (!/^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(d)) { aviso.textContent = "Confira o WhatsApp com DDD."; campo.setAttribute("aria-invalid", "true"); campo.focus(); return; }
      campo.removeAttribute("aria-invalid");
      var fim = function (ok) { // só diz "Pronto" quando o número chegou de verdade
        env.disabled = false; if (!ok) { aviso.textContent = "Não consegui enviar agora. Tente de novo ou toque no botão do WhatsApp."; return; }
        q1("[data-campo]").hidden = true; q1("[data-pronto]").hidden = false; q1("[data-pronto]").focus(); deixou = true;
      };
      env.disabled = true;
      if (TESTE) { log(c.tipo, {}); fim(true); }
      else if (!window.QuirkPixel || !window.QuirkPixel.numero) fim(false);
      else if (window.QuirkPixel.numero(d, c.tipo, false, fim) === false) fim(false);
    });
    return f;
  }
  var deixou = false; // já deixou o número nesta visita: não pede de novo
  function iscaFotos() {
    var ficha = document.querySelector(".corpo .ficha"), hero = document.querySelector(".hero .acoes"), f;
    if (ficha && document.querySelector('form[data-lead="visita"]')) {
      f = caixaNumero({ id: "isca", classe: "isca", tipo: "isca_fotos_preco", botao: "Receber fotos e preço deste imóvel no WhatsApp", pronto: "Pronto! Já já a Ana te chama no WhatsApp com as fotos e o valor." });
      f.style.cssText = "margin:20px 0"; ficha.insertAdjacentElement("afterend", f);
    } else if (hero && document.querySelector('form[data-lead="encomenda"]')) {
      f = caixaNumero({ id: "isca", classe: "isca", tipo: "isca_opcoes", escuro: true, botao: "Receber opções no WhatsApp", pronto: "Pronto! Já já a Ana te chama no WhatsApp com as opções." });
      f.style.cssText = "margin:14px 0 0;max-width:440px"; hero.insertAdjacentElement("afterend", f);
    }
  }
  /* Clicou no WhatsApp e voltou ao site: uma faixa no pé da página oferece que a Ana chame. O botão abre a conversa como sempre. Uma vez por visita. */
  function voltaDoZap() {
    var saiu = 0, clicou = false, mostrou = false;
    document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[href]"); if (a && (a.hasAttribute("data-whatsapp") || ZAP_RE.test(a.href))) clicou = true; }, true);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") { if (clicou) saiu = Date.now(); return; }
      if (!saiu || mostrou || deixou || Date.now() - saiu < 2000) return;
      mostrou = true;
      var w = document.createElement("div"); w.id = "volta-faixa"; w.setAttribute("role", "region"); w.setAttribute("aria-label", "A Ana pode chamar você");
      w.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:70;background:#fffdf8;color:#14212b;border-top:1px solid #dccfb8;box-shadow:0 -8px 24px rgba(0,0,0,.12);padding:12px 52px calc(12px + env(safe-area-inset-bottom)) 16px";
      var f = caixaNumero({ id: "volta", classe: "volta", tipo: "volta_whatsapp", rotulo: "Não conseguiu mandar a mensagem? Deixe seu WhatsApp e a Ana te chama.", pronto: "Pronto! Já já a Ana te chama no WhatsApp." });
      f.style.cssText = "max-width:560px;margin:0 auto"; w.appendChild(f);
      var x = document.createElement("button"); x.type = "button"; x.setAttribute("aria-label", "Fechar"); x.textContent = "×";
      x.style.cssText = "position:absolute;top:4px;right:4px;width:44px;height:44px;border:0;background:none;font-size:26px;color:#14212b;cursor:pointer";
      x.onclick = function () { w.remove(); document.documentElement.classList.remove("volta-aberta"); };
      w.appendChild(x);
      var st = document.createElement("style"); st.textContent = "html.volta-aberta .barra,html.volta-aberta #qk-pref{visibility:hidden!important}html.volta-aberta .zap-flutuante{bottom:calc(var(--volta-alt,170px) + 14px)!important}"; document.head.appendChild(st);
      document.documentElement.classList.add("volta-aberta"); document.body.appendChild(w); log("volta_do_whatsapp", {});
      var mede = function () { document.documentElement.style.setProperty("--volta-alt", w.offsetHeight + "px"); }; mede(); // o botão redondo sobe e fica livre
      if (window.ResizeObserver) new ResizeObserver(mede).observe(w);
    });
  }

  /* O link flutuante "Preferências de cookies" some enquanto um aviso do número está na tela (Sierra 27/12). Ele continua no rodapé. */
  function avisoLegivel() {
    var av = document.querySelectorAll("#isca-nota, .hero .isca, form[data-lead] input[name=whatsapp] + p"); if (!av.length || !("IntersectionObserver" in window)) return;
    var st = document.createElement("style"); st.textContent = "html.aviso-na-tela #qk-pref{visibility:hidden!important}"; document.head.appendChild(st);
    var vis = new Map(), io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { vis.set(x.target, x.isIntersecting); });
      var tem = false; vis.forEach(function (v) { if (v) tem = true; });
      document.documentElement.classList.toggle("aviso-na-tela", tem);
    });
    av.forEach(function (a) { io.observe(a); });
  }

  /* ---------- barra fixa de ação no celular: some no topo e perto do formulário ---------- */
  function barraFixa() {
    var barra = document.querySelector("[data-barra-fixa]");
    if (!barra || !("IntersectionObserver" in window)) return;
    var topo = document.querySelector("[data-topo]"), alvos = document.querySelectorAll("[data-esconde-barra]");
    var vis = new Map();
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { vis.set(x.target, x.isIntersecting); });
      var esconde = false; vis.forEach(function (v) { if (v) esconde = true; });
      barra.classList.toggle("on", !esconde);
    });
    if (topo) io.observe(topo);
    alvos.forEach(function (a) { io.observe(a); });
  }

  function iniciar() {
    var escolha = local.get("cookies");
    if (escolha === "sim" && local.get("cookies_v") !== "2026-12-07") escolha = null; // texto novo: pergunta de novo
    if (escolha === "sim") { ligaGoogle(); ligaPixel(); quirk(true); }
    else if (escolha === "nao") quirk(false);
    else if (!escolha && (RASTREIO || TESTE)) avisoCookies();
    document.querySelectorAll("[data-cookies]").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); avisoCookies(); });
    });
    prepararZap(); prepararForms(); iscaFotos(); avisoLegivel(); voltaDoZap(); barraFixa();
    document.addEventListener("click", cliqueContato);
    log("page_view", { pagina: location.pathname });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
