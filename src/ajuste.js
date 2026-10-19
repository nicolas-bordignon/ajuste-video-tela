// Ajuste de Vídeo à Tela — em tela cheia, se a tela é mais larga que o vídeo (ex.: ultrawide 21:9 × vídeo
// 16:9), dá zoom até preencher a largura (corta em cima/embaixo). Tela igual ou mais estreita (16:9, 16:10):
// nunca mexe.
//   Automático só nos SITES DE FILMES (filmes "cinema" já têm faixas pretas embutidas, então o corte cai no
//   preto). Nos outros sites (YouTube…), só sob demanda: Alt+Shift+Z liga/desliga no vídeo atual (também
//   desliga num filme). Ao sair da tela cheia volta ao padrão. O botão da extensão liga/desliga o automático.
// O ajuste vai numa folha de estilo própria (com !important) sobre um atributo no <video>: o site (ex.: YouTube)
// reescreve o style do vídeo o tempo todo, e mexer nele fazia o vídeo piscar. Dois casos:
//   <video> do tamanho da tela cheia (Netflix e muitos players) → object-fit: cover (sem transform);
//   <video> é uma caixa 16:9 dentro da tela (YouTube)          → scale() SOMADO ao transform do site
//     (a Netflix centraliza o vídeo com transform; substituí-lo deslocava o vídeo para a direita e para baixo).
// Desfaz ao sair da tela cheia. Liga/desliga pelo botão da extensão ou Alt+Shift+Z.
(() => {
  const TOLERANCIA = 1.02;       // ignora diferenças pequenas (ex.: 16:9 × 1,79)
  const MARCA = "data-ajuste-video-tela";
  const ESTILO_ID = "ajuste-video-tela-estilo";
  const SITES_FILMES = /(^|\.)(netflix\.com|primevideo\.com|disneyplus\.com|max\.com|hbomax\.com|tv\.apple\.com|paramountplus\.com|globoplay\.globo\.com)$/;
  const siteDeFilme = SITES_FILMES.test(location.hostname) ||
    (/(^|\.)amazon\.[a-z.]+$/.test(location.hostname) && location.pathname.includes("/gp/video"));
  let ligado = true;             // automático nos sites de filmes (botão da extensão)
  let forcado = null;            // Alt+Shift+Z no vídeo atual: true = preencher, false = não, null = padrão
  let atual = null;              // { video, zoom } aplicado agora

  const telaCheia = () => document.fullscreenElement || document.webkitFullscreenElement;

  function videoPrincipal(raiz) {
    if (!raiz) return null;
    if (raiz.tagName === "VIDEO") return raiz;
    const videos = [...raiz.querySelectorAll("video")].filter((v) => v.videoWidth > 0);
    return videos.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || null;
  }

  function folha() {
    let s = document.getElementById(ESTILO_ID);
    if (!s) {
      s = document.createElement("style");
      s.id = ESTILO_ID;
      (document.head || document.documentElement).appendChild(s);
    }
    return s;
  }

  function limpa() {
    if (atual) atual.video.removeAttribute(MARCA);
    atual = null;
    const s = document.getElementById(ESTILO_ID);
    if (s) s.remove();
  }

  function zoomDesejado() {
    const raiz = telaCheia();
    if (!raiz) return null;
    const quer = forcado !== null ? forcado : (ligado && siteDeFilme);
    if (!quer) return null;
    const video = videoPrincipal(raiz);
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    // área real da tela cheia (no Wayland, window.screen pode devolver o monitor principal, não o atual)
    const largura = raiz.clientWidth || window.innerWidth, altura = raiz.clientHeight || window.innerHeight;
    if (!largura || !altura) return null;
    const proporcaoTela = largura / altura, proporcaoVideo = video.videoWidth / video.videoHeight;
    if (proporcaoTela <= proporcaoVideo * TOLERANCIA) return null;   // tela não é mais larga: vídeo inteiro
    const zoom = +(proporcaoTela / proporcaoVideo).toFixed(4);
    // clientWidth/Height são o tamanho de layout (não mudam com transform): o vídeo já ocupa a tela cheia?
    const ocupaTudo = video.clientWidth >= largura * 0.97 && video.clientHeight >= altura * 0.97;
    return { video, zoom, modo: ocupaTudo ? "cover" : "scale" };
  }

  function aplica() {
    const alvo = zoomDesejado();
    if (!alvo) return limpa();
    if (atual && atual.video === alvo.video && atual.zoom === alvo.zoom && atual.modo === alvo.modo) return;   // nada mudou
    if (atual && atual.video !== alvo.video) atual.video.removeAttribute(MARCA);
    if (alvo.modo === "cover") {
      folha().textContent = `video[${MARCA}] { object-fit: cover !important; }`;
    } else {
      // transform do site lido sem o nosso (atributo ainda ausente), para somar o zoom em vez de substituir
      alvo.video.removeAttribute(MARCA);
      const base = getComputedStyle(alvo.video).transform;
      folha().textContent = `video[${MARCA}] { transform: ${base && base !== "none" ? base + " " : ""}scale(${alvo.zoom}) !important; }`;
    }
    alvo.video.setAttribute(MARCA, "");
    atual = alvo;
  }

  // reaplica quando entra/sai da tela cheia, troca de vídeo/resolução ou muda de monitor
  let agendado = null;
  const agenda = () => { clearTimeout(agendado); agendado = setTimeout(aplica, 150); };
  const mudouTelaCheia = () => { if (!telaCheia()) forcado = null; agenda(); };   // saiu: volta ao padrão
  document.addEventListener("fullscreenchange", mudouTelaCheia);
  document.addEventListener("webkitfullscreenchange", mudouTelaCheia);
  window.addEventListener("resize", agenda);
  document.addEventListener("loadedmetadata", agenda, true);
  document.addEventListener("resize", agenda, true);   // <video> dispara "resize" ao mudar de resolução

  browser.storage.local.get("ligado").then(({ ligado: l = true }) => { ligado = l; agenda(); });
  browser.storage.onChanged.addListener((m) => { if ("ligado" in m) { ligado = m.ligado.newValue; agenda(); } });
  // Alt+Shift+Z alterna o preenchimento do vídeo em tela cheia nesta página. Em tela cheia, Netflix/YouTube
  // capturam as teclas e o atalho de extensão do Firefox não dispara: por isso a tecla é tratada aqui, na fase
  // de captura (o script roda em document_start, antes dos scripts do site). O comando do Firefox continua
  // valendo fora desses casos; a janela de 400 ms evita alternar duas vezes se os dois chegarem.
  let ultimaAlternancia = 0;
  function alternaVideo() {
    if (!telaCheia() || Date.now() - ultimaAlternancia < 400) return;
    ultimaAlternancia = Date.now();
    forcado = !atual;           // se está preenchido, desliga; se não, liga
    aplica();
    browser.runtime.sendMessage({ retorno: atual ? "ON" : "OFF" }).catch(() => {});
  }
  window.addEventListener("keydown", (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyZ" && telaCheia()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      alternaVideo();
    }
  }, true);
  browser.runtime.onMessage.addListener((msg) => { if (msg === "alternar-video") alternaVideo(); });
})();
