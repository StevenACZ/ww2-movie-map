export interface Gestures {
  ready(): boolean;
  grab(): boolean;
  release(): void;
  orbit(dx: number, dy: number): void;
  slide(dx: number, dy: number): void;
  zoom(factor: number): void;
  tap(touch: boolean): void;
}

const SLOP = 4;
const TOUCH_SLOP = 9;

interface Finger {
  x: number;
  y: number;
}

export class DirectorInput {
  private readonly fingers = new Map<number, Finger>();
  private mode: "none" | "orbit" | "slide" = "none";
  private moved = false;
  private sliding = false;
  private startX = 0;
  private startY = 0;
  private wheel: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly el: HTMLElement,
    private readonly gestures: Gestures
  ) {
    el.addEventListener("pointerdown", this.down);
    el.addEventListener("pointermove", this.move);
    el.addEventListener("pointerup", this.up);
    el.addEventListener("pointercancel", this.cancel);
    el.addEventListener("wheel", this.scroll, { passive: false });
    el.addEventListener("contextmenu", this.menu);
    el.style.cursor = "grab";
  }

  private down = (event: PointerEvent) => {
    if (!this.gestures.ready()) return;
    event.preventDefault();
    this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try {
      this.el.setPointerCapture(event.pointerId);
    } catch {}
    if (this.fingers.size === 1) {
      this.moved = false;
      this.startX = event.clientX;
      this.startY = event.clientY;
      this.mode =
        event.button === 2 || event.button === 1 || event.shiftKey
          ? "slide"
          : "orbit";
    } else {
      this.begin();
      this.mode = "slide";
      this.sliding = false;
      [this.startX, this.startY] = this.middle();
    }
  };

  private middle(): [number, number] {
    const [a, b] = [...this.fingers.values()] as [Finger, Finger];
    return [(a.x + b.x) / 2, (a.y + b.y) / 2];
  }

  private begin() {
    if (this.moved) return;
    this.moved = this.gestures.grab();
    if (this.moved) this.el.style.cursor = "grabbing";
  }

  private move = (event: PointerEvent) => {
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    const slop = event.pointerType === "touch" ? TOUCH_SLOP : SLOP;
    if (
      !this.moved &&
      Math.hypot(event.clientX - this.startX, event.clientY - this.startY) <
        slop
    )
      return;
    if (!this.moved) {
      finger.x = event.clientX;
      finger.y = event.clientY;
    }
    this.begin();
    if (!this.moved) return;
    const height = this.el.clientHeight || 1;
    if (this.fingers.size >= 2) {
      const [a, b] = [...this.fingers.values()] as [Finger, Finger];
      const [x, y] = this.middle();
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      finger.x = event.clientX;
      finger.y = event.clientY;
      const next = Math.hypot(a.x - b.x, a.y - b.y);
      const [nx, ny] = this.middle();
      this.sliding ||=
        Math.hypot(nx - this.startX, ny - this.startY) > TOUCH_SLOP;
      if (this.sliding)
        this.gestures.slide((nx - x) / height, (ny - y) / height);
      if (gap > 8 && next > 8) this.gestures.zoom(gap / next);
      return;
    }
    const dx = (event.clientX - finger.x) / height;
    const dy = (event.clientY - finger.y) / height;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (this.mode === "slide") this.gestures.slide(dx, dy);
    else this.gestures.orbit(dx, dy);
  };

  private up = (event: PointerEvent) => {
    if (!this.fingers.delete(event.pointerId)) return;
    if (this.fingers.size) {
      this.mode = "orbit";
      return;
    }
    this.el.style.cursor = "grab";
    if (this.moved) this.gestures.release();
    else if (event.button === 0)
      this.gestures.tap(event.pointerType === "touch");
    this.mode = "none";
  };

  private cancel = (event: PointerEvent) => {
    if (!this.fingers.delete(event.pointerId) || this.fingers.size) return;
    this.el.style.cursor = "grab";
    if (this.moved) this.gestures.release();
    this.mode = "none";
  };

  private scroll = (event: WheelEvent) => {
    event.preventDefault();
    if (!this.gestures.ready() || !this.gestures.grab()) return;
    const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1;
    const delta = Math.max(-240, Math.min(240, event.deltaY * unit));
    this.gestures.zoom(Math.exp(delta * (event.ctrlKey ? 0.01 : 0.0016)));
    clearTimeout(this.wheel);
    this.wheel = setTimeout(() => {
      if (!this.fingers.size) this.gestures.release();
    }, 160);
  };

  private menu = (event: Event) => event.preventDefault();

  dispose() {
    clearTimeout(this.wheel);
    const el = this.el;
    el.removeEventListener("pointerdown", this.down);
    el.removeEventListener("pointermove", this.move);
    el.removeEventListener("pointerup", this.up);
    el.removeEventListener("pointercancel", this.cancel);
    el.removeEventListener("wheel", this.scroll);
    el.removeEventListener("contextmenu", this.menu);
    el.style.cursor = "";
    this.fingers.clear();
  }
}
