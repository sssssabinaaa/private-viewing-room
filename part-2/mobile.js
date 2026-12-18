// Keynote uses relative URLs for JSON, PDF pages, images, and movie tracks.
// Inside this frame, serve those requests from the unlocked in-memory files.
(() => {
  const resolve = parent.mobileAssetURL;
  if (!resolve) {
    location.replace('./');
    return;
  }
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url, ...args) {
    return open.call(this, method, resolve(url), ...args);
  };
  const fetchFile = window.fetch.bind(window);
  window.fetch = (input, options) => fetchFile(
    typeof input === 'string' || input instanceof URL ? resolve(input) : input, options
  );
  const NativeWorker = window.Worker;
  if (NativeWorker) window.Worker = class extends NativeWorker {
    constructor(url, options) { super(resolve(url), options); }
  };
  const setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function(name, value) {
    return setAttribute.call(this, name, name === 'src' ? resolve(value) : value);
  };
  for (const type of [HTMLScriptElement, HTMLImageElement, HTMLMediaElement, HTMLSourceElement]) {
    const src = Object.getOwnPropertyDescriptor(type.prototype, 'src');
    if (src?.set) Object.defineProperty(type.prototype, 'src', {
      ...src, set(value) { src.set.call(this, resolve(value)); }
    });
  }
})();
window.makeInlineVideo=()=>{const v=document.createElement('video');v.playsInline=true;v.muted=true;v.defaultMuted=true;return v};
for(const name of ['keydown','click','touchstart','touchend','mousemove','pointerdown']) window.addEventListener(name,e=>parent.handleDeck(e),{capture:true,passive:false});
