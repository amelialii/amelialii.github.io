// Ask for everything the first screen needs as soon as the page starts, instead of
// finding out file by file. Other pages share this HTML, so it only runs on the homepage.
const HAS_ROOM_FOR_DESK = '(min-width: 800px) and (min-height: 480px)';
const DESK = {
  page: '/desk/DeskPage.jsx',
  files: [['poster.webp', 'image'], ['wallpaper.webp', 'image', 'cors'], ['studio.hdr', 'fetch', 'cors'], ['mug.webp', 'image', 'cors'], ['boba.webp', 'image', 'cors']],
};
const PHONE = {
  page: '/phone/PhonePage.jsx',
  files: [['desk.webp', 'image'], ['wallpaper.webp', 'image']],
};

function listDownloads({ page, files }, bundle) {
  const output = Object.values(bundle);
  const chunk = output.find((item) => item.facadeModuleId?.endsWith(page));
  const pictures = files.map(([name, as, cors]) => {
    const asset = output.find((item) => item.type === 'asset' && item.name === name);
    if (!asset) throw new Error(`${name} is not in the build`);
    return { rel: 'preload', as, href: asset.fileName, cors };
  });
  const code = [chunk.fileName, ...chunk.imports].map((href) => ({ rel: 'modulepreload', href, cors: 'cors' }));
  const styles = [chunk, ...chunk.imports.map((name) => bundle[name])]
    .flatMap((item) => [...item.viteMetadata.importedCss])
    .map((href) => ({ rel: 'preload', as: 'style', href, cors: 'cors' }));
  const [first, ...rest] = pictures.map((picture, i) => ({ ...picture, priority: i ? 'low' : 'high' }));
  return [first, ...code, ...styles, ...rest].map(({ rel, as = '', href, cors, priority = 'auto' }) => (
    [rel, as, `/${href}`, cors ? 1 : 0, priority]
  ));
}

export function earlyDownloads() {
  return {
    name: 'early-downloads',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const lists = JSON.stringify([listDownloads(PHONE, bundle), listDownloads(DESK, bundle)]);
        const script = `if(location.pathname==='/'){${lists}[+matchMedia('${HAS_ROOM_FOR_DESK}').matches].forEach(function(d){`
          + "var l=document.createElement('link');l.rel=d[0];if(d[1])l.as=d[1];if(d[3])l.crossOrigin='';l.fetchPriority=d[4];l.href=d[2];document.head.append(l)})}";
        return html.replace('<script type="module"', `<script>${script}</script>\n    <script type="module"`);
      },
    },
  };
}
