(function () {
  "use strict";
  var ua = navigator.userAgent || "";
  var hasMobileToken = /iPhone|iPod|Android|Mobile|IEMobile|Opera Mini/i.test(ua);
  var hasDesktopOS = /Macintosh|Mac OS X|Windows NT|X11|CrOS/i.test(ua);
  var isCriOSDesktop = /CriOS\//i.test(ua) && !hasMobileToken;
  var isTouch =
    (navigator.maxTouchPoints && navigator.maxTouchPoints > 1) ||
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  var shortSide = Math.min(window.screen.width || 9999, window.screen.height || 9999);
  if ((isCriOSDesktop || (hasDesktopOS && !hasMobileToken)) && isTouch && shortSide <= 520) {
    var vp = document.getElementById("viewport-meta");
    var curW = window.innerWidth || shortSide;
    var scale = Math.max(0.25, Math.min(1, curW / 1040)).toFixed(3);
    if (vp) {
      vp.setAttribute("content", "width=1040, initial-scale=" + scale + ", viewport-fit=cover");
    }
    document.documentElement.classList.add("is-requested-desktop");
  }
})();
