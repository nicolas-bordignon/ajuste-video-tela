// Liga/desliga o ajuste (botão na barra e Alt+Shift+Z). Estado em storage.local, lido pelos content scripts.
async function atualizaBotao(ligado) {
  await browser.browserAction.setTitle({
    title: `Ajuste de Vídeo à Tela: ${ligado ? "ligado (clique para desligar)" : "desligado (clique para ligar)"}`,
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
browser.commands.onCommand.addListener((c) => c === "alternar" && alternar());
browser.storage.local.get("ligado").then(({ ligado = true }) => atualizaBotao(ligado));
