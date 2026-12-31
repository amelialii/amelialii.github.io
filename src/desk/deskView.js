import * as THREE from 'three';
import { ARRANGEMENT } from './arrangement.js';
import { buildDesk, createRenderer, disposeDesk } from './buildDesk.js';

export const FIELD_OF_VIEW = 28;
const ZOOM_MS = 1700;
const FACING_BY = 0.84;
const DRIFT = 0.5;
const POINTER_EASE = 0.05;
const SHADOW_EVERY = 3;
const PIXEL_RATIOS = [2, 1.5, 1.1];
const SLOW_FRAME_MS = 26;
const SAMPLE_FRAMES = 45;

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
  signal, onLaptopClick, onOpened, onClosed, onDeskMove, onContextLost,
}) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = createRenderer();
  const quality = createQualityControl(renderer);
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.3, 90);
  let desk;
  try {
    desk = await buildDesk(renderer);
    signal.throwIfAborted();
  } catch (error) {
    if (desk) disposeDesk(desk.scene);
    renderer.dispose();
    throw error;
  }
  const { scene, macbook, cats, boba } = desk;
  const { screen } = macbook;
  const viewport = { width: 1, height: 1 };
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  const zoom = { value: 0, from: 0, goal: 0, startedAt: 0 };
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  const lookTarget = new THREE.Vector3();
  const approach = new THREE.Vector3();
  const screenCenter = new THREE.Vector3();
  const screenNormal = new THREE.Vector3();
  const screenTurn = new THREE.Quaternion();
  const raycaster = new THREE.Raycaster();

  let frameRequest = 0;
  let frameCount = 0;
  let previousTime = 0;
  let needsFrame = true;

  function placeCamera(progress) {
    const { from, to, fitAspect } = ARRANGEMENT.camera;
    const pullBack = Math.max(1, fitAspect / camera.aspect);
    lookTarget.fromArray(to);
    approach.fromArray(from).sub(lookTarget).multiplyScalar(pullBack);
    approach.x += eased.x * DRIFT * (1 - progress);
    approach.y -= eased.y * DRIFT * 0.5 * (1 - progress);

    screen.group.getWorldPosition(screenCenter);
    screenNormal.set(0, 0, 1).applyQuaternion(screen.group.getWorldQuaternion(screenTurn));
    const closest = (screen.visibleHeight(camera.aspect) * macbook.scale) / 2 / halfFov;
    const distance = THREE.MathUtils.lerp(approach.length(), closest, progress);
    // Face the screen before it fills the window, so their edges line up.
    const facing = THREE.MathUtils.smoothstep(progress, 0, FACING_BY);
    approach.normalize().lerp(screenNormal, facing).normalize();
    lookTarget.lerp(screenCenter, facing);
    camera.position.copy(lookTarget).addScaledVector(approach, distance);
    camera.lookAt(lookTarget);
    camera.updateMatrixWorld();
  }

  function boxAround({ group, outline: points }) {
    const outline = new THREE.Box2();
    const corner = new THREE.Vector3();
    for (const point of points) {
      corner.copy(point).applyMatrix4(group.matrixWorld).project(camera);
      outline.expandByPoint(corner);
    }
    return {
      left: ((outline.min.x + 1) / 2) * viewport.width,
      top: ((1 - outline.max.y) / 2) * viewport.height,
      width: ((outline.max.x - outline.min.x) / 2) * viewport.width,
      height: ((outline.max.y - outline.min.y) / 2) * viewport.height,
    };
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
    if (zoom.value === 0) onDeskMove({ cats: boxAround(cats), boba: boxAround(boba) });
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
