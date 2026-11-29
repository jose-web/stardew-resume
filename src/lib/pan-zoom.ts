/**
 * Acción de Svelte (`use:panZoom={options}`) para moverse por el mapa como en un visor:
 *   - arrastrar con ratón, dedo o lápiz (con inercia al soltar);
 *   - rueda: zoom hacia el cursor. En la página completa hace falta Ctrl/⌘ (si no, la rueda
 *     desplazaría el mapa en vez de la página) y se avisa con `onWheelHint`;
 *   - pellizco con dos dedos, doble clic (Mayús + doble clic aleja);
 *   - teclado con el visor enfocado: flechas, + / − y 0.
 * El elemento es el lienzo transformado (origen arriba a la izquierda); su padre es el visor.
 * El mapa nunca se puede sacar del visor: si cabe, se centra; si no, sus bordes no pasan del visor.
 * Un arrastre no cuenta como clic, así que no abre cofres ni edificios por accidente.
 */
export interface PanZoomView {
  scale: number;
  fitScale: number;
  x: number;
  y: number;
  viewportW: number;
  viewportH: number;
  contentW: number;
  contentH: number;
}

export interface PanZoomControls {
  zoomIn(): void;
  zoomOut(): void;
  reset(): void;
  /** Centra el punto (fracciones 0-1 del mapa) con el zoom dado como múltiplo del encaje. */
  focus(fx: number, fy: number, zoom?: number): void;
  /** Vuelve a encajar el mapa tras cambiar de ubicación. */
  notifyLocationChanged(): void;
}

export interface PanZoomOptions {
  onReady?: (controls: PanZoomControls) => void;
  onChange?: (view: PanZoomView) => void;
  /** La rueda solo hace zoom con Ctrl/⌘ (para no secuestrar el scroll de la página). */
  wheelNeedsModifier?: boolean;
  onWheelHint?: () => void;
}

const MAX_ZOOM = 8;
const DRAG_THRESHOLD = 5;

export function panZoom(node: HTMLElement, options: PanZoomOptions = {}) {
  const viewport = node.parentElement as HTMLElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let scale = 1;
  let fitScale = 1;
  let x = 0;
  let y = 0;
  let userMoved = false;

  const content = () => node.firstElementChild as HTMLElement | null;
  const size = () => ({ w: content()?.offsetWidth ?? 0, h: content()?.offsetHeight ?? 0 });

  // Sin will-change: con él, el navegador rasteriza el mapa una vez y al hacer zoom estira esa
  // textura suavizándola (se ve borroso). Sin él vuelve a pintarlo nítido a cada escala.
  node.style.transformOrigin = '0 0';

  /** Si el mapa cabe en un eje, centrado; si no, sin huecos por los bordes. */
  function clamp() {
    const { w, h } = size();
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const cw = w * scale;
    const ch = h * scale;
    x = cw <= vw ? (vw - cw) / 2 : Math.min(0, Math.max(vw - cw, x));
    y = ch <= vh ? (vh - ch) / 2 : Math.min(0, Math.max(vh - ch, y));
  }

  function apply(animate = false) {
    clamp();
    node.style.transition = animate && !reducedMotion ? 'transform 220ms ease-out' : '';
    node.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    const { w, h } = size();
    options.onChange?.({
      scale, fitScale, x, y, viewportW: viewport.clientWidth, viewportH: viewport.clientHeight, contentW: w, contentH: h,
    });
  }

  function fit() {
    const { w, h } = size();
    if (!w || !h || !viewport.clientWidth || !viewport.clientHeight) return;
    fitScale = Math.min(viewport.clientWidth / w, viewport.clientHeight / h);
    if (!userMoved) {
      scale = fitScale;
      x = 0;
      y = 0;
    } else {
      scale = Math.min(Math.max(scale, fitScale), fitScale * MAX_ZOOM);
    }
    apply();
  }

  /** Cambia el zoom dejando quieto el punto (px, py) del visor. */
  function zoomAt(px: number, py: number, next: number, animate = false) {
    const target = Math.min(Math.max(next, fitScale), fitScale * MAX_ZOOM);
    x = px - ((px - x) * target) / scale;
    y = py - ((py - y) * target) / scale;
    scale = target;
    userMoved = true;
    apply(animate);
  }

  const centre = () => [viewport.clientWidth / 2, viewport.clientHeight / 2] as const;

  function local(event: { clientX: number; clientY: number }) {
    const r = viewport.getBoundingClientRect();
    return [event.clientX - r.left, event.clientY - r.top] as const;
  }

  // --- Punteros: arrastre con inercia y pellizco ---
  const pointers = new Map<number, { x: number; y: number }>();
  let dragged = false;
  let startX = 0;
  let startY = 0;
  let pinchDistance = 0;
  let velocity = { x: 0, y: 0, t: 0 };
  let inertia = 0;

  const stopInertia = () => cancelAnimationFrame(inertia);

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    stopInertia();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      dragged = false;
      startX = event.clientX;
      startY = event.clientY;
      velocity = { x: 0, y: 0, t: performance.now() };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
      dragged = true;
    }
  }

  function onPointerMove(event: PointerEvent) {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    if (pointers.size === 2) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const [mx, my] = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      if (pinchDistance > 0) zoomAt(mx, my, scale * (distance / pinchDistance));
      pinchDistance = distance;
      return;
    }
    if (!dragged && Math.hypot(event.clientX - startX, event.clientY - startY) < DRAG_THRESHOLD) return;
    if (!dragged) {
      dragged = true;
      viewport.dataset.dragging = 'true';
      node.setPointerCapture(event.pointerId);
    }
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    const now = performance.now();
    const dt = Math.max(1, now - velocity.t);
    velocity = { x: dx / dt, y: dy / dt, t: now };
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    x += dx;
    y += dy;
    userMoved = true;
    apply();
  }

  function onPointerUp(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size > 0) return;
    delete viewport.dataset.dragging;
    pinchDistance = 0;
    // Inercia: sigue deslizando con la velocidad del último movimiento y frena poco a poco.
    if (dragged && !reducedMotion && performance.now() - velocity.t < 80) {
      let { x: vx, y: vy } = velocity;
      let previous = performance.now();
      const step = (now: number) => {
        const dt = now - previous;
        previous = now;
        x += vx * dt;
        y += vy * dt;
        apply();
        vx *= Math.pow(0.992, dt);
        vy *= Math.pow(0.992, dt);
        if (Math.hypot(vx, vy) > 0.02) inertia = requestAnimationFrame(step);
      };
      inertia = requestAnimationFrame(step);
    }
  }

  /** Tras un arrastre, el clic que dispara el navegador al soltar no debe abrir nada. */
  function onClickCapture(event: MouseEvent) {
    if (!dragged) return;
    event.stopPropagation();
    event.preventDefault();
    dragged = false;
  }

  function onWheel(event: WheelEvent) {
    if (options.wheelNeedsModifier && !event.ctrlKey && !event.metaKey) {
      options.onWheelHint?.();
      return;
    }
    event.preventDefault();
    stopInertia();
    const [px, py] = local(event);
    // deltaMode 1 = líneas (Firefox): unos 16 px cada una.
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    zoomAt(px, py, scale * Math.exp(-delta * 0.002));
  }

  function onDoubleClick(event: MouseEvent) {
    const [px, py] = local(event);
    zoomAt(px, py, event.shiftKey ? scale / 2 : scale * 2, true);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.target !== viewport) return;
    const step = 80;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
    };
    if (moves[event.key]) {
      x += moves[event.key][0];
      y += moves[event.key][1];
      userMoved = true;
      apply(true);
    } else if (event.key === '+' || event.key === '=') {
      controls.zoomIn();
    } else if (event.key === '-' || event.key === '_') {
      controls.zoomOut();
    } else if (event.key === '0') {
      controls.reset();
    } else {
      return;
    }
    event.preventDefault();
  }

  const controls: PanZoomControls = {
    zoomIn() { zoomAt(...centre(), scale * 1.6, true); },
    zoomOut() { zoomAt(...centre(), scale / 1.6, true); },
    reset() { userMoved = false; scale = fitScale; apply(true); },
    focus(fx, fy, zoom = 3) {
      const { w, h } = size();
      scale = Math.min(fitScale * zoom, fitScale * MAX_ZOOM);
      x = viewport.clientWidth / 2 - fx * w * scale;
      y = viewport.clientHeight / 2 - fy * h * scale;
      userMoved = true;
      apply(true);
    },
    notifyLocationChanged() { userMoved = false; requestAnimationFrame(fit); },
  };

  node.addEventListener('pointerdown', onPointerDown);
  node.addEventListener('pointermove', onPointerMove);
  node.addEventListener('pointerup', onPointerUp);
  node.addEventListener('pointercancel', onPointerUp);
  node.addEventListener('click', onClickCapture, true);
  node.addEventListener('dblclick', onDoubleClick);
  viewport.addEventListener('wheel', onWheel, { passive: false });
  viewport.addEventListener('keydown', onKeyDown);

  // Medir un fotograma después: recién montado, el DOM aún no tiene tamaño.
  const resizeObserver = new ResizeObserver(fit);
  const frame = requestAnimationFrame(() => {
    const el = content();
    if (el) resizeObserver.observe(el);
    resizeObserver.observe(viewport);
    fit();
  });

  options.onReady?.(controls);

  return {
    destroy() {
      cancelAnimationFrame(frame);
      stopInertia();
      resizeObserver.disconnect();
      node.removeEventListener('pointerdown', onPointerDown);
      node.removeEventListener('pointermove', onPointerMove);
      node.removeEventListener('pointerup', onPointerUp);
      node.removeEventListener('pointercancel', onPointerUp);
      node.removeEventListener('click', onClickCapture, true);
      node.removeEventListener('dblclick', onDoubleClick);
      viewport.removeEventListener('wheel', onWheel);
      viewport.removeEventListener('keydown', onKeyDown);
    },
  };
}
