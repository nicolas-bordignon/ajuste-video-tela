// Ajuste de Vídeo à Tela — em tela cheia, compara a proporção do monitor com a do vídeo:
//   monitor mais largo que o vídeo (ex.: 21:9 × 16:9) → zoom até preencher a largura (corta em cima/embaixo,
//   onde filmes já costumam ter faixas pretas embutidas);
//   monitor igual ou mais estreito (16:9, 16:10)      → vídeo inteiro, sem mexer.
// Desfaz ao sair da tela cheia. Liga/desliga pelo botão da extensão ou Alt+Shift+Z.
(() => {
  const TOLERANCIA = 1.02;       // ignora diferenças pequenas (ex.: 16:9 × 1,79)
  const MARCA = "data-ajuste-video-tela";
  let ligado = true;
  let observador = null;

  const telaCheia = () => document.fullscreenElement || document.webkitFullscreenElement;

  function videoPrincipal(raiz) {
    if (!raiz) return null;
    if (raiz.tagName === "VIDEO") return raiz;
    const videos = [...raiz.querySelectorAll("video")].filter((v) => v.videoWidth > 0);
    return videos.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || null;
  }

  function limpa() {
    if (observador) { observador.disconnect(); observador = null; }
    document.querySelectorAll(`video[${MARCA}]`).forEach((v) => {
      v.style.removeProperty("transform");
      v.style.removeProperty("transform-origin");
      v.removeAttribute(MARCA);
    });
  }

  function aplica() {
    limpa();
    const raiz = telaCheia();
    if (!ligado || !raiz) return;
    const video = videoPrincipal(raiz);
    if (!video || !video.videoWidth || !video.videoHeight) return;
    // área real da tela cheia (no Wayland, window.screen pode devolver o monitor principal, não o atual)
    const largura = raiz.clientWidth || window.innerWidth, altura = raiz.clientHeight || window.innerHeight;
    if (!largura || !altura) return;
    const proporcaoTela = largura / altura;
    const proporcaoVideo = video.videoWidth / video.videoHeight;
    if (proporcaoTela <= proporcaoVideo * TOLERANCIA) return;   // tela não é mais larga: vídeo inteiro
    const zoom = proporcaoTela / proporcaoVideo;
    video.style.setProperty("transform", `scale(${zoom.toFixed(4)})`, "important");
    video.style.setProperty("transform-origin", "center center", "important");
    video.setAttribute(MARCA, zoom.toFixed(3));
    vigia(video);
  }

  // o site (ex.: YouTube) reescreve o estilo do vídeo ao redimensionar: reaplica se o zoom sumir
  function vigia(video) {
    if (observador) observador.disconnect();
    observador = new MutationObserver(() => {
      if (telaCheia() && ligado && !video.style.transform.includes("scale")) agenda();
    });
    observador.observe(video, { attributes: true, attributeFilter: ["style"] });
  }

  // reaplica quando entra/sai da tela cheia, troca de vídeo/resolução ou muda de monitor
  let agendado = null;
  const agenda = () => { clearTimeout(agendado); agendado = setTimeout(aplica, 150); };
  document.addEventListener("fullscreenchange", agenda);
  document.addEventListener("webkitfullscreenchange", agenda);
  window.addEventListener("resize", agenda);
  document.addEventListener("loadedmetadata", agenda, true);
  document.addEventListener("resize", agenda, true);   // <video> dispara "resize" ao mudar de resolução

  browser.storage.local.get("ligado").then(({ ligado: l = true }) => { ligado = l; agenda(); });
  browser.storage.onChanged.addListener((m) => { if ("ligado" in m) { ligado = m.ligado.newValue; agenda(); } });
})();
