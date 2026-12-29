const isInvisible = (color) => color === 'transparent' || color.endsWith(', 0)');

function paintBox(context, element, origin) {
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const border = parseFloat(style.borderTopWidth);
  if (isInvisible(style.backgroundColor) && !border) return;
  context.beginPath();
  context.roundRect(box.x - origin.x, box.y - origin.y, box.width, box.height, parseFloat(style.borderTopLeftRadius) || 0);
  context.fillStyle = style.backgroundColor;
  context.fill();
  if (!border) return;
  context.beginPath();
  context.roundRect(
    box.x - origin.x + border / 2,
    box.y - origin.y + border / 2,
    box.width - border,
    box.height - border,
    Math.max(0, parseFloat(style.borderTopLeftRadius) - border / 2),
  );
  context.strokeStyle = style.borderTopColor;
  context.lineWidth = border;
  context.stroke();
}

function paintText(context, textNode, origin) {
  const range = document.createRange();
  range.selectNodeContents(textNode);
  const box = range.getBoundingClientRect();
  const style = getComputedStyle(textNode.parentElement);
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.fillStyle = style.color;
  const metrics = context.measureText(textNode.data);
  const contentHeight = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
  const baseline = box.y + (box.height - contentHeight) / 2 + metrics.fontBoundingBoxAscent;
  context.fillText(textNode.data, box.x - origin.x, baseline - origin.y);
}

export async function paintElement(root) {
  const images = [...root.querySelectorAll('img')];
  await Promise.all(images.map((image) => image.decode()));
  const bounds = root.getBoundingClientRect();
  const scale = Math.max(2, window.devicePixelRatio);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bounds.width * scale);
  canvas.height = Math.round(bounds.height * scale);
  const context = canvas.getContext('2d');
  context.scale(canvas.width / bounds.width, canvas.height / bounds.height);

  for (const element of [root, ...root.querySelectorAll('*')]) {
    if (getComputedStyle(element).visibility === 'hidden') continue;
    paintBox(context, element, bounds);
    if (element instanceof HTMLImageElement) {
      const box = element.getBoundingClientRect();
      context.drawImage(element, box.x - bounds.x, box.y - bounds.y, box.width, box.height);
    }
    [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE && node.data.trim())
      .forEach((node) => paintText(context, node, bounds));
  }
  return { canvas, width: bounds.width, height: bounds.height };
}
