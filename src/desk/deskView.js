import * as THREE from 'three';
import { WIDE } from './arrangements.js';
import { buildDesk, createRenderer, disposeDesk } from './buildDesk.js';

const ZOOM_MS = 1700;
const DRIFT = 0.5;
const POINTER_EASE = 0.05;
const SHADOW_EVERY = 3;
const PIXEL_RATIOS = [2, 1.5, 1.1];
const SLOW_FRAME_MS = 26;
const SAMPLE_FRAMES = 45;

// Keep the clickable area steady as the cats breathe and flick their tails.
// These are the tip of each tail, the highest ear and the closest paw.
const CAT_OUTLINE = [
  new THREE.Vector3(-1.67, 0.46, -0.13),
  new THREE.Vector3(1.64, 0.13, -0.4),
  new THREE.Vector3(0.9, 1.01, 0.45),
  new THREE.Vector3(-0.9, 0, 1.2),
];

const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function createQualityControl(renderer) {
  let level = 0;
  let frames = 0;
  let elapsed = 0;
  const ratio = () => Math.min(window.devicePixelRatio, PIXEL_RATIOS[level]);
  return {
    ratio,
    sample(frameMs) {
      if (frameMs > 250) return;
      frames++;
      elapsed += frameMs;
      if (frames < SAMPLE_FRAMES) return;
      const isSlow = elapsed / frames > SLOW_FRAME_MS;
      frames = 0;
      elapsed = 0;
      if (!isSlow || level === PIXEL_RATIOS.length - 1) return;
      level++;
      renderer.setPixelRatio(ratio());
    },
  };
}

export async function createDeskView(container, {
  signal, onLaptopClick, onOpened, onClosed, onCatsMove, onContextLost,
}) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = createRenderer();
  const quality = createQualityControl(renderer);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.3, 90);
  let desk;
  try {
    desk = await buildDesk(renderer, WIDE);
    signal.throwIfAborted();
  } catch (error) {
    if (desk) disposeDesk(desk.scene);
    renderer.dispose();
    throw error;
  }
  const { scene, macbook, cats } = desk;
  const { screen } = macbook;
  const viewport = { width: 1, height: 1 };
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  const zoom = { value: 0, from: 0, goal: 0, startedAt: 0 };
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  const restingPosition = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const screenCenter = new THREE.Vector3();
  const screenNormal = new THREE.Vector3();
  const screenTurn = new THREE.Quaternion();
  const raycaster = new THREE.Raycaster();

  let frameRequest = 0;
  let frameCount = 0;
  let previousTime = 0;
  let needsFrame = true;

  function placeCamera(progress) {
    const { from, to, fitAspect } = WIDE.camera;
    const pullBack = Math.max(1, fitAspect / camera.aspect);
    lookTarget.fromArray(to);
    restingPosition.fromArray(from).sub(lookTarget).multiplyScalar(pullBack).add(lookTarget);
    restingPosition.x += eased.x * DRIFT * (1 - progress);
    restingPosition.y -= eased.y * DRIFT * 0.5 * (1 - progress);

    screen.group.getWorldPosition(screenCenter);
    screenNormal.set(0, 0, 1).applyQuaternion(screen.group.getWorldQuaternion(screenTurn));
    const distance = (screen.visibleHeight(camera.aspect) * macbook.scale) / 2 / halfFov;
    const closeUp = screenNormal.multiplyScalar(distance).add(screenCenter);
    camera.position.lerpVectors(restingPosition, closeUp, progress);
    camera.lookAt(lookTarget.lerp(screenCenter, Math.min(1, progress * 1.25)));
    camera.updateMatrixWorld();
  }

  function outlineCats() {
    const outline = new THREE.Box2();
    const corner = new THREE.Vector3();
    for (const point of CAT_OUTLINE) {
      corner.copy(point).applyMatrix4(cats.group.matrixWorld).project(camera);
      outline.expandByPoint(corner);
    }
    onCatsMove({
      left: ((outline.min.x + 1) / 2) * viewport.width,
      top: ((1 - outline.max.y) / 2) * viewport.height,
      width: ((outline.max.x - outline.min.x) / 2) * viewport.width,
      height: ((outline.max.y - outline.min.y) / 2) * viewport.height,
    });
  }

  function advanceZoom(now) {
    if (zoom.value === zoom.goal) return;
    const progress = reducedMotion ? 1 : Math.min(1, (now - zoom.startedAt) / ZOOM_MS);
    zoom.value = THREE.MathUtils.lerp(zoom.from, zoom.goal, progress);
    needsFrame = true;
    if (progress < 1) return;
    if (zoom.goal === 1) onOpened();
    else onClosed();
  }

  function renderFrame(now) {
    advanceZoom(now);
    if (!reducedMotion) {
      eased.x += (pointer.x - eased.x) * POINTER_EASE;
      eased.y += (pointer.y - eased.y) * POINTER_EASE;
      cats.animate(now / 1000, eased);
    }
    const progress = easeInOut(zoom.value);
    scene.updateMatrixWorld();
    placeCamera(progress);
    screen.arrange(viewport, camera, progress);
    renderer.shadowMap.autoUpdate = frameCount % SHADOW_EVERY === 0;
    renderer.render(scene, camera);
    if (zoom.value === 0) outlineCats();
    frameCount++;
    needsFrame = false;
  }

  function tick(now) {
    frameRequest = requestAnimationFrame(tick);
    const isOpen = zoom.value === 1 && zoom.goal === 1;
    const isIdle = isOpen || (reducedMotion && zoom.value === zoom.goal);
    if (isIdle && !needsFrame) {
      previousTime = 0;
      return;
    }
    if (previousTime) quality.sample(now - previousTime);
    previousTime = now;
    renderFrame(now);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    Object.assign(viewport, { width, height });
    renderer.setPixelRatio(quality.ratio());
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    needsFrame = true;
  }

  function isOverLaptop(event) {
    if (zoom.value !== 0) return false;
    const spot = new THREE.Vector2(
      (event.clientX / viewport.width) * 2 - 1,
      1 - (event.clientY / viewport.height) * 2,
    );
    raycaster.setFromCamera(spot, camera);
    return raycaster.intersectObject(macbook.group, true).length > 0;
  }

  function zoomTo(goal) {
    if (zoom.goal === goal) return;
    Object.assign(zoom, { from: zoom.value, goal, startedAt: performance.now() });
    needsFrame = true;
  }

  const listeners = new AbortController();
  const listen = (target, type, handler) => target.addEventListener(type, handler, { signal: listeners.signal });
  listen(window, 'pointermove', (event) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  });
  listen(container, 'pointermove', (event) => {
    container.style.cursor = isOverLaptop(event) ? 'pointer' : '';
  });
  listen(container, 'click', (event) => {
    if (isOverLaptop(event)) onLaptopClick();
  });
  listen(renderer.domElement, 'webglcontextlost', onContextLost);
  const resizeObserver = new ResizeObserver(resize);

  container.append(renderer.domElement);
  resizeObserver.observe(container);
  resize();
  renderFrame(performance.now());
  frameRequest = requestAnimationFrame(tick);

  return {
    open: () => zoomTo(1),
    close: () => zoomTo(0),
    paintScreen(pictures) {
      screen.paint(pictures);
      needsFrame = true;
    },
    dispose() {
      cancelAnimationFrame(frameRequest);
      listeners.abort();
      resizeObserver.disconnect();
      disposeDesk(scene);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
