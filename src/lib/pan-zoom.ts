const MAX_SCALE = 4;

export interface PanZoomControls {
  zoomIn(): void;
  zoomOut(): void;
  reset(): void;
  /** Vuelve a encajar el mapa tras cambiar de ubicación dentro de la ventana. */
  notifyLocationChanged(): void;
}

/**
 * Acción de Svelte (`use:panZoom={controls => ...}`) para hacer zoom y arrastrar el mapa en las
 * ventanas emergentes. El elemento es el lienzo transformado; su padre es la ventana visible.
 * Rueda, arrastre con puntero y pellizco con dos dedos.
 */
export function panZoom(node: HTMLElement, onReady?: (controls: PanZoomControls) => void) {
  let scale = 1;
  let fitScale = 1;
  let x = 0;
  let y = 0;
  let userInteracted = false;

  let dragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  let pinchStartDistance = 0;
  let pinchStartScale = 1;

  const apply = () => {
    node.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };

  // The map's natural size (driven by its tile aspect ratio) rarely matches the popup
  // viewport's aspect ratio, so we scale it down to fit entirely on first view instead
  // of leaving it cropped. Reset returns to this fit, not to 1:1.
  const fitToContainer = () => {
    const viewport = node.parentElement;
    const content = node.firstElementChild as HTMLElement | null;
    if (!viewport || !content || content.clientWidth === 0 || content.clientHeight === 0) return;

    fitScale = Math.min(viewport.clientWidth / content.clientWidth, viewport.clientHeight / content.clientHeight, 1);

    if (!userInteracted) {
      scale = fitScale;
      x = 0;
      y = 0;
      apply();
    }
  };

  const setScale = (value: number) => {
    scale = Math.min(MAX_SCALE, Math.max(fitScale, value));
    apply();
  };

  const touchDistance = (event: TouchEvent) => {
    const [a, b] = [event.touches[0], event.touches[1]];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    userInteracted = true;
    setScale(scale - event.deltaY * 0.0015);
  };

  const onPointerDown = (event: PointerEvent) => {
    userInteracted = true;
    dragging = true;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!dragging) return;
    x += event.clientX - lastPointerX;
    y += event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    apply();
  };

  const onPointerUp = () => { dragging = false; };

  const onTouchStart = (event: TouchEvent) => {
    if (event.touches.length !== 2) return;
    userInteracted = true;
    pinchStartDistance = touchDistance(event);
    pinchStartScale = scale;
  };

  const onTouchMove = (event: TouchEvent) => {
    if (event.touches.length !== 2 || pinchStartDistance === 0) return;
    event.preventDefault();
    setScale(pinchStartScale * (touchDistance(event) / pinchStartDistance));
  };

  const onTouchEnd = () => { pinchStartDistance = 0; };

  node.addEventListener('wheel', onWheel, { passive: false });
  node.addEventListener('pointerdown', onPointerDown);
  node.addEventListener('pointermove', onPointerMove);
  node.addEventListener('pointerup', onPointerUp);
  node.addEventListener('pointerleave', onPointerUp);
  node.addEventListener('touchstart', onTouchStart);
  node.addEventListener('touchmove', onTouchMove, { passive: false });
  node.addEventListener('touchend', onTouchEnd);

  apply();

  // Deferred a frame: right after the island renders, the DOM hasn't been laid out yet,
  // so measuring immediately would read a zero size.
  let resizeObserver: ResizeObserver | undefined;
  const frame = requestAnimationFrame(() => {
    const content = node.firstElementChild;
    if (content) {
      resizeObserver = new ResizeObserver(fitToContainer);
      resizeObserver.observe(content);
    }
    fitToContainer();
  });

  onReady?.({
    zoomIn() { userInteracted = true; setScale(scale + 0.5); },
    zoomOut() { userInteracted = true; setScale(scale - 0.5); },
    reset() { userInteracted = false; scale = fitScale; x = 0; y = 0; apply(); },
    notifyLocationChanged() { userInteracted = false; requestAnimationFrame(fitToContainer); },
  });

  return {
    destroy() {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('pointerdown', onPointerDown);
      node.removeEventListener('pointermove', onPointerMove);
      node.removeEventListener('pointerup', onPointerUp);
      node.removeEventListener('pointerleave', onPointerUp);
      node.removeEventListener('touchstart', onTouchStart);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', onTouchEnd);
    },
  };
}
