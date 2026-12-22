const CLOSE_PX = 110;
const FLING = 0.5;

/** Phone gesture for a bottom card: drag down to close, drag up to grow. */
export function useSwipePanel(
  panel: Ref<HTMLElement | undefined>,
  close: () => void
) {
  const tall = ref(false);
  const dragging = ref(false);
  let startY = 0;
  let startTime = 0;
  let delta = 0;
  let active = false;

  function onPointerdown(event: PointerEvent) {
    if (
      event.button !== 0 ||
      !window.matchMedia("(max-width: 899px)").matches ||
      (event.target as HTMLElement).closest("button, a")
    )
      return;
    active = true;
    delta = 0;
    startY = event.clientY;
    startTime = event.timeStamp;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function onPointermove(event: PointerEvent) {
    if (!active || !panel.value) return;
    delta = event.clientY - startY;
    dragging.value = true;
    const y = delta > 0 ? delta : delta * 0.25;
    panel.value.style.transform = `translate3d(0, ${y}px, 0)`;
  }

  function onPointerup(event: PointerEvent) {
    if (!active || !panel.value) return;
    active = false;
    dragging.value = false;
    const velocity = delta / Math.max(1, event.timeStamp - startTime);
    panel.value.style.removeProperty("transform");
    if (delta > CLOSE_PX || velocity > FLING) {
      if (tall.value && delta < CLOSE_PX * 2) tall.value = false;
      else close();
    } else if (delta < -40 || velocity < -FLING) {
      tall.value = true;
    }
  }

  return {
    tall,
    dragging,
    handle: {
      pointerdown: onPointerdown,
      pointermove: onPointermove,
      pointerup: onPointerup,
      pointercancel: onPointerup,
    },
  };
}
