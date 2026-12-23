import { type Group, type Mesh, Vector3 } from "three";
import { aim, BAY, bay, bomb, bomber } from "./aircraft";
import { center, ramp, type Shot } from "./shots";
import type { CineStage } from "./stage";

export interface SortieSpec {
  bomb: "little-boy" | "fat-man";
  first: number;
  close: number;
  over: number;
  drop: number;
  ride: number;
  release: number;
  burst: number;
  burstHeight: number;
  x: number;
  speed: number;
  height: number;
  trail: {
    from: number;
    to: number;
    at: [x: number, y: number, z: number];
    speed: [x: number, z: number];
    yaw: number;
  };
}

export class Sortie {
  readonly plane = new Vector3();
  readonly falling = new Vector3();
  private readonly planes: Group[];
  private readonly shell: Mesh;
  private readonly bay: ReturnType<typeof bay>;

  constructor(
    private readonly stage: CineStage,
    private readonly spec: SortieSpec
  ) {
    const own = spec.bomb === "fat-man" ? "triangle-n" : "circle-r";
    this.planes = [0, 1, 2].map((i) =>
      bomber(stage.env, true, i ? "circle-r" : own)
    );
    this.bay = bay(stage.env);
    this.planes[0]!.add(this.bay.group);
    this.shell = bomb(stage.env, spec.bomb);
    stage.scene.add(...this.planes, this.shell);
  }

  static at(spec: SortieSpec, t: number, out: Vector3) {
    const run = t - spec.release;
    const away = Math.max(0, run - 0.6);
    return out.set(
      spec.x - run * spec.speed + away * away * 0.012,
      spec.height,
      0.05 - away * away * 0.02
    );
  }

  update(t: number, shot: Shot, index: number) {
    const { spec, plane, falling } = this;
    const { trail } = spec;
    Sortie.at(spec, t, plane);
    const flying = t >= spec.close && t < spec.burst;
    const trailing = t >= trail.from && t < trail.to;
    const turnBack = ramp(spec.release + 0.6, spec.release + 4, t);
    this.planes.forEach((mesh, i) => {
      mesh.visible = flying || (trailing && i === 1);
      if (!mesh.visible) return;
      if (trailing)
        mesh.position.set(
          trail.at[0] + (t - trail.from) * trail.speed[0],
          trail.at[1],
          trail.at[2] + (t - trail.from) * trail.speed[1]
        );
      else
        mesh.position.set(
          plane.x + (i ? 0.075 + i * 0.05 : 0),
          plane.y +
            (i ? 0.006 - i * 0.012 : 0) +
            Math.sin(t * 0.7 + i) * 0.0006,
          plane.z + (i === 1 ? -0.1 : i === 2 ? 0.13 : 0)
        );
      mesh.quaternion.copy(
        aim(
          trailing ? trail.yaw : -Math.PI / 2 - (i ? 0 : turnBack * 0.5),
          0,
          (i || trailing ? 0 : -turnBack * 0.85) +
            Math.sin(t * 0.9 + i * 2) * 0.012
        )
      );
    });
    const run = t - spec.release;
    const drop = Math.max(0, run);
    this.bay.open(ramp(-3.2, -1.4, run) - ramp(1.1, 1.9, run));
    this.shell.visible = run >= 0 && t < spec.burst;
    const fall = Math.min(1, drop / (spec.burst - spec.release));
    const early = Math.min(drop, 2);
    if (t < spec.ride)
      falling.set(
        spec.x - run * spec.speed - BAY,
        spec.height - 0.0004 - 0.0052 * early * early,
        0.05
      );
    else {
      const v = (t - spec.ride) / (spec.burst - spec.ride);
      falling.set(
        4.9 * (1 - v) ** 1.25,
        spec.burstHeight + (spec.height - 1.07) * (1 - v ** 1.18),
        0.05 * (1 - v)
      );
    }
    this.shell.position.copy(falling);
    this.shell.quaternion.copy(
      aim(
        -Math.PI / 2,
        t < spec.ride ? -0.16 * early : -0.95 - fall * 0.5,
        Math.sin(t * 2.1) * 0.05
      )
    );
    this.frame(t, shot, index - spec.first, run);
  }

  private frame(t: number, shot: Shot, step: number, run: number) {
    const { spec, plane: p, falling: f, stage } = this;
    if (step === 0) {
      const u = (t - spec.close) / (spec.over - spec.close);
      shot.eye = [[t, p.x - 0.052 + u * 0.012, p.y + 0.019, p.z - 0.062]];
      shot.look = [[t, p.x + 0.012, p.y - 0.004, p.z + 0.006]];
      shot.fov = [[t, 36]];
      shot.near = 0.006;
    } else if (step === 1) {
      const u = (t - spec.over) / (spec.drop - spec.over);
      shot.eye = [[t, p.x + 0.074 - u * 0.01, p.y + 0.056, p.z + 0.022]];
      shot.look = [[t, p.x - 0.052, p.y - 0.062, p.z - 0.006]];
      shot.fov = [[t, 42]];
      shot.near = 0.006;
    } else if (step === 2) {
      shot.eye = [
        [t, spec.x - run * spec.speed - 0.034, spec.height - 0.0175, 0.066],
      ];
      shot.look = [[t, f.x * 0.75 + p.x * 0.25, f.y * 0.6 + p.y * 0.4, 0.05]];
      shot.fov = [[t, 34 + 6 * ramp(0.2, 1.4, run)]];
      shot.near = 0.003;
    } else if (step === 3) {
      const u = (t - spec.ride) / (spec.burst - spec.ride);
      const l = Math.hypot(f.x + 0.2, f.y, f.z + 0.3);
      const dx = (-0.2 - f.x) / l;
      const dy = -f.y / l;
      const dz = (-0.3 - f.z) / l;
      const back = 0.0088 - u * 0.0022;
      shot.eye = [
        [
          t,
          f.x - dx * back + 0.0019,
          f.y - dy * back + 0.0013,
          f.z - dz * back + 0.0022,
        ],
      ];
      shot.look = [[t, f.x + dx * 0.05, f.y + dy * 0.05, f.z + dz * 0.05]];
      shot.fov = [[t, 44]];
      shot.near = 0.0014;
    }
    if (step === 0 || step === 1) center(shot, p.x, p.y, p.z);
    else if (step === 3) center(shot, f.x, f.y, f.z);
    if (step >= 0 && step <= 2) stage.shadow(p.x, p.z, 0.05, p.y);
    else if (step === 3) stage.shadow(f.x, f.z, 0.004, f.y);
  }
}
