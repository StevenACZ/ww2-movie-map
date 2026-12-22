type Snap = 0 | 1 | 2;

interface SheetOptions {
  sheet: Ref<HTMLElement | undefined>;
  peek: Ref<HTMLElement | undefined>;
  query?: string;
}

const FLING = 0.45;
const TAP_SLOP = 6;

/** Bottom sheet with three stops: 0 peek, 1 half, 2 full. */
export function useSheet({
  sheet,
  peek,
  query = "(max-width: 899px)",
}: SheetOptions) {
  const snap = ref<Snap>(0);
  const dragging = ref(false);
  let media: MediaQueryList | undefined;
  let resize: ResizeObserver | undefined;
  let startY = 0;
  let startOffset = 0;
  let lastY = 0;
  let lastTime = 0;
  let velocity = 0;
  let moved = false;
  let active = false;

  function offsets(): [number, number, number] {
    const height = sheet.value?.offsetHeight ?? 0;
    const closed = Math.max(0, height - (peek.value?.offsetHeight ?? 0));
    const half = Math.max(0, height - Math.round(window.innerHeight * 0.58));
    return [closed, Math.min(half, closed), 0];
  }

  function rest() {
    const element = sheet.value;
    if (!element) return;
    if (!media?.matches) {
      element.style.removeProperty("transform");
      element.style.removeProperty("--sheet-rest");
      return;
    }
    const y = offsets()[snap.value];
    element.style.transform = `translate3d(0, ${y}px, 0)`;
    element.style.setProperty("--sheet-rest", `${y}px`);
  }

  function to(value: Snap) {
    snap.value = value;
    rest();
  }

  function onPointerdown(event: PointerEvent) {
    if (!media?.matches || event.button !== 0) return;
    active = true;
    moved = false;
    startY = lastY = event.clientY;
    lastTime = event.timeStamp;
    velocity = 0;
    startOffset = offsets()[snap.value];
  }

  function onPointermove(event: PointerEvent) {
    if (!active || !sheet.value) return;
    const delta = event.clientY - startY;
    if (!moved) {
      if (Math.abs(delta) < TAP_SLOP) return;
      moved = true;
      dragging.value = true;
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    const elapsed = event.timeStamp - lastTime;
    if (elapsed > 0)
      velocity = 0.6 * ((event.clientY - lastY) / elapsed) + 0.4 * velocity;
    lastY = event.clientY;
    lastTime = event.timeStamp;
    const [closed] = offsets();
    const y = Math.max(0, Math.min(closed, startOffset + delta));
    sheet.value.style.transform = `translate3d(0, ${y}px, 0)`;
  }

  function onPointerup(event: PointerEvent) {
    if (!active) return;
    active = false;
    if (!moved) return;
    dragging.value = false;
    const stops = offsets();
    const y = startOffset + (event.clientY - startY);
    if (Math.abs(velocity) > FLING) {
      const next = snap.value + (velocity < 0 ? 1 : -1);
      return to(Math.max(0, Math.min(2, next)) as Snap);
    }
    const nearest = stops
      .map((stop, index) => ({ index, gap: Math.abs(stop - y) }))
      .sort((a, b) => a.gap - b.gap)[0]!;
    to(nearest.index as Snap);
  }

  function onClickCapture(event: MouseEvent) {
    if (!moved) return;
    moved = false;
    event.stopPropagation();
    event.preventDefault();
  }

  onMounted(() => {
    media = window.matchMedia(query);
    media.addEventListener("change", rest);
    resize = new ResizeObserver(() => {
      if (!dragging.value) rest();
    });
    if (sheet.value) resize.observe(sheet.value);
    if (peek.value) resize.observe(peek.value);
    rest();
  });

  onBeforeUnmount(() => {
    media?.removeEventListener("change", rest);
    resize?.disconnect();
  });

  return {
    snap,
    dragging,
    to,
    handle: {
      pointerdown: onPointerdown,
      pointermove: onPointermove,
      pointerup: onPointerup,
      pointercancel: onPointerup,
    },
    onClickCapture,
  };
}
