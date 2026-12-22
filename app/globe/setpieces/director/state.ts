export interface DirectorBus {
  frame: ((t: number, duration: number) => void) | null;
  tap: ((touch: boolean) => void) | null;
}
