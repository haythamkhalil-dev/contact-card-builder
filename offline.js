// Contact Card Builder: using the app without internet, and installing it. The browser's own part of
// this is in sw.js, which keeps a copy of the app.
//
// 1. New version  offering it, but only while reloading loses nothing
// 2. Installing   the button for it
// 3. Start

(function () {
  "use strict";

  const app = window.ContactCard;
  const update = document.getElementById("update");

  // ---------------------------------------------------------------------------
  // 1. New version
  // ---------------------------------------------------------------------------

  let next = null; // the service worker of a new version that is ready

  // The form is saved as it's typed, so reloading brings it back. When the browser blocks storage,
  // it would be lost: then nothing is offered while something is typed (app.reloadIsSafe), and the
  // new version starts by itself once the app was closed everywhere.
  function drawUpdate() {
    const offer = Boolean(next) && app.reloadIsSafe();
    // Drawn only when it changes, so that screen readers announce it once and not at every key.
    const shown = offer ? app.text("newVersion") + " " + app.text("reload") : "";
    if (update.textContent === shown) return;
    update.replaceChildren();
    if (!offer) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn-text";
    button.textContent = app.text("reload");
    button.addEventListener("click", useNewVersion);
    update.append(app.text("newVersion") + " ", button);
  }

  function useNewVersion() {
    // Asked again: another tab may have saved its own form since the button was drawn.
    if (!app.reloadIsSafe()) {
      drawUpdate();
      return;
    }
    const worker = next;
    const reload = function () { if (worker.state === "activated") location.reload(); };
    worker.addEventListener("statechange", reload);
    worker.postMessage("use the new version"); // to sw.js
    reload(); // when it already took over, because of a click in another tab
  }

  // ---------------------------------------------------------------------------
  // 2. Installing
  // ---------------------------------------------------------------------------

  // Only Chromium browsers tell the page that it can be installed. In others it's in their menu.
  const install = document.getElementById("install");
  let invitation = null;
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault(); // no banner over the page: the button is enough
    invitation = event;
    install.hidden = false;
  });
  install.addEventListener("click", function () {
    install.hidden = true; // an invitation works once
    invitation.prompt();
  });
  window.addEventListener("appinstalled", function () { install.hidden = true; });

  // ---------------------------------------------------------------------------
  // 3. Start
  // ---------------------------------------------------------------------------

  async function start() {
    const registration = await navigator.serviceWorker.register("sw.js");
    const look = function () {
      // Without an active one, this is the first visit and not a new version.
      if (!registration.waiting || !registration.active) return;
      next = registration.waiting;
      drawUpdate();
    };
    const watch = function () {
      if (registration.installing) registration.installing.addEventListener("statechange", look);
    };
    registration.addEventListener("updatefound", watch);
    watch();
    look();

    await navigator.serviceWorker.ready; // the whole copy is saved
    document.getElementById("offline-ready").hidden = false;
  }

  app.onChange(drawUpdate);

  // Files opened from disk need no copy, and browsers don't allow one there. localhost has none
  // either, so that a change in a file shows right away: http://127.0.0.1 is for testing this.
  // In a frame, the page is being tested.
  const wanted = location.protocol.startsWith("http") && location.hostname !== "localhost" && window === window.top;
  if (wanted && "serviceWorker" in navigator) {
    // After the page has loaded, so that the copy doesn't slow down the first screen.
    window.addEventListener("load", function () {
      start().catch(function () { /* blocked, or no connection: the app works without it */ });
    });
  }
})();
