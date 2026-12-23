import type { InjectionKey, Ref } from "vue";

/** First two sections below the fold, once the page has loaded. */
const PEEK = "120% 0px";
/** From the first touch or scroll on, whole sections load this far ahead. */
const AHEAD = "200% 0px";

type Watch = (element: Element, show: () => void) => () => void;

const NEAR_IMAGES: InjectionKey<Watch> = Symbol("near-images");

/**
 * Holds the images of the sections of `root` until the reader gets near them.
 * Browsers fetch lazy images up to 2500 px away, which on a phone is the page.
 */
export function provideNearImages(root: Ref<HTMLElement | undefined>) {
  const waiting = new Map<Element, () => void>();
  let peek: IntersectionObserver | undefined;
  let ahead: IntersectionObserver | undefined;

  function show(element: Element) {
    waiting.get(element)?.();
    waiting.delete(element);
    peek?.unobserve(element);
  }

  function glance() {
    if (ahead || peek) return;
    peek = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries)
          if (isIntersecting) show(target);
      },
      { rootMargin: PEEK }
    );
    for (const element of waiting.keys()) peek.observe(element);
  }

  function follow() {
    release();
    if (ahead || !root.value) return;
    ahead = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          ahead?.unobserve(target);
          for (const element of [...waiting.keys()])
            if (target.contains(element)) show(element);
        }
      },
      { rootMargin: AHEAD }
    );
    for (const section of root.value.children) ahead.observe(section);
  }

  function release() {
    window.removeEventListener("pointerdown", follow);
    window.removeEventListener("scroll", follow);
    window.removeEventListener("load", glance);
  }

  provide(NEAR_IMAGES, (element, reveal) => {
    if (ahead) {
      reveal();
      return () => {};
    }
    waiting.set(element, reveal);
    peek?.observe(element);
    return () => {
      waiting.delete(element);
      peek?.unobserve(element);
    };
  });

  onMounted(() => {
    if (window.scrollY > 0) return follow();
    window.addEventListener("pointerdown", follow, { passive: true });
    window.addEventListener("scroll", follow, { passive: true });
    if (document.readyState === "complete") glance();
    else window.addEventListener("load", glance);
  });

  onBeforeUnmount(() => {
    release();
    peek?.disconnect();
    ahead?.disconnect();
  });
}

/** Whether the images of a component may load: always, unless a page holds them. */
export function useNearImage(element: Ref<HTMLElement | undefined>) {
  const watchNear = inject(NEAR_IMAGES, null);
  const near = ref(!watchNear);
  let stop: (() => void) | undefined;

  onMounted(() => {
    if (!element.value) return;
    stop = watchNear?.(element.value, () => (near.value = true));
  });
  onBeforeUnmount(() => stop?.());

  return { near, held: !!watchNear };
}
