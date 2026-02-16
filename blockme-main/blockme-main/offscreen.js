const endSound = new Audio(chrome.runtime.getURL("assets/sounds/end_beep.wav"));

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "playEndBeep") {
    endSound.currentTime = 0;
    endSound.play();
  }
});
