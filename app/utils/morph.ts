export function morphFrom(element: Element | null | undefined, name: string) {
  if (!element || !("startViewTransition" in document)) return;
  for (const other of document.querySelectorAll<HTMLElement>(
    `[data-morph="${name}"]`
  ))
    other.style.viewTransitionName = "none";
  const target = element as HTMLElement;
  target.dataset.morph = name;
  target.style.viewTransitionName = name;
}
