// Single integration point for the Poki SDK. Everything here is a no-op until the SDK
// <script> is added to index.html, so the prototype makes no external requests and shows no ads.
(function () {
  const LB = window.LB;
  const sdk = () => window.PokiSDK;
  let ready = Promise.resolve(), playing = false;
  LB.poki = {
    init() {
      if (sdk()) ready = sdk().init().catch(() => {});
      return ready.then(() => { if (sdk()) sdk().gameLoadingFinished(); });
    },
    gameplayStart() { if (!playing) { playing = true; if (sdk()) sdk().gameplayStart(); } },
    gameplayStop() { if (playing) { playing = false; if (sdk()) sdk().gameplayStop(); } },
    // Call between levels once ads are wanted.
    commercialBreak() {
      return sdk() ? sdk().commercialBreak(() => LB.audio.suspend()).then(() => LB.audio.unlock()) : Promise.resolve();
    }
  };
})();
