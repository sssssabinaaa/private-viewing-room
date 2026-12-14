async function prepareMobilePlayer(key, report) {
  const urls = new Map();
  const mime = {json:'application/json', pdf:'application/pdf', js:'text/javascript',
    png:'image/png', jpeg:'image/jpeg', mp4:'video/mp4', mov:'video/mp4'};
  async function load(path) {
    const name = new TextEncoder().encode(path.normalize('NFC'));
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', name));
    const id = Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
    const response = await fetch('data/' + id + (path === 'assets/player/main.js' ? '?v=navigation-1' : '?v=abyaudit-2'));
    if (!response.ok) throw new Error('Could not download the presentation. Please try again.');
    const bytes = new Uint8Array(await response.arrayBuffer());
    let plain;
    try {
      plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes.slice(0,12), additionalData:name}, key, bytes.subarray(12));
    } catch {
      throw new Error(path === 'assets/header.json' ? 'Check the password and try again.' : 'Could not read the presentation. Please reload and try again.');
    }
    const blob = new Blob([plain], {type:mime[path.split('.').pop()]});
    urls.set(path, URL.createObjectURL(blob));
    return blob;
  }
  try {
    const header = JSON.parse(await (await load('assets/header.json')).text());
    const files = new Set(['assets/player/main.js', 'assets/player/pdfjs/pdf.worker.min.js']);
    for (const slide of header.slideList) {
      const dir = 'assets/' + slide + '/';
      const info = JSON.parse(await (await load(dir + slide + '.json')).text());
      files.add(dir + 'thumbnail.jpeg');
      for (const asset of Object.values(info.assets)) {
        for (const file of Object.values(asset.url || {})) files.add(dir + file);
      }
    }
    const pending = [...files];
    let done = 0;
    async function download() {
      while (pending.length) {
        await load(pending.pop());
        report('Loading presentation… ' + Math.round(++done / files.size * 100) + '%');
      }
    }
    await Promise.all(Array.from({length:4}, download));
    const base = new URL('./', location.href).href;
    window.mobileAssetURL = value => {
      if (!value || /^(blob:|data:)/i.test(value)) return value;
      const url = new URL(value, base);
      if (!url.href.startsWith(base)) return value;
      return urls.get(decodeURIComponent(url.href.slice(base.length).split(/[?#]/)[0])) || value;
    };
  } catch (error) {
    for (const url of urls.values()) URL.revokeObjectURL(url);
    throw error;
  }
}
