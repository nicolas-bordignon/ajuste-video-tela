// Botão na barra: liga/desliga o automático dos sites de filmes (storage.local, lido pelos content scripts).
// Alt+Shift+Z: alterna o preenchimento do vídeo em tela cheia na aba atual (qualquer site).
async function atualizaBotao(ligado) {
  await browser.browserAction.setTitle({
    title: `Ajuste de Vídeo à Tela — automático nos sites de filmes: ${ligado ? "ligado (clique para desligar)" : "desligado (clique para ligar)"}\nAlt+Shift+Z: preencher/voltar o vídeo atual`,
  });
  await browser.browserAction.setBadgeText({ text: ligado ? "" : "off" });
  await browser.browserAction.setBadgeBackgroundColor({ color: "#D9737F" });
  await browser.browserAction.setBadgeTextColor({ color: "#21242B" });
}

async function alternar() {
  const { ligado = true } = await browser.storage.local.get("ligado");
  await browser.storage.local.set({ ligado: !ligado });
  await atualizaBotao(!ligado);
}

browser.browserAction.onClicked.addListener(alternar);
browser.commands.onCommand.addListener(async (c) => {
  if (c !== "alternar-video") return;
  const [aba] = await browser.tabs.query({ active: true, currentWindow: true });
  if (aba) browser.tabs.sendMessage(aba.id, "alternar-video").catch(() => {});   // vai para todos os frames
});
browser.storage.local.get("ligado").then(({ ligado = true }) => atualizaBotao(ligado));

// retorno visual do Alt+Shift+Z (vindo do content script): "ON"/"OFF" no ícone por 1 s
browser.runtime.onMessage.addListener(async (msg, remetente) => {
  if (!msg || !msg.retorno || !remetente.tab) return;
  const tabId = remetente.tab.id;
  await browser.browserAction.setBadgeBackgroundColor({ color: msg.retorno === "ON" ? "#66B285" : "#7F848E", tabId });
  await browser.browserAction.setBadgeText({ text: msg.retorno, tabId });
  setTimeout(() => browser.browserAction.setBadgeText({ text: null, tabId }).catch(() => {}), 1000);
});
