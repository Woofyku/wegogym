const TURN = Math.PI * 2;
/** Temps que met un élan à tomber au tiers, en secondes. */
const GLIDE = 1.1;
/** Le plus vite qu'un élan puisse aller, en radians par seconde. */
const FASTEST = 24;
const TWIRL_SECONDS = 1.7;

/** Le mouvement du badge : on le tient, on le lance, il ralentit et reste où il s'arrête. L'angle n'a pas de limite. */
export class Spin {
  /** En radians ; 0 = de face. */
  angle = 0;
  private speed = 0;
  private twirling = 0;
  private held = false;

  get moving(): boolean {
    return this.twirling > 0 || (!this.held && this.speed !== 0);
  }

  /** Un tour complet qui s'arrête de face. */
  twirl(): void {
    this.speed = 0;
    this.twirling = 1;
    this.angle = -TURN;
  }

  grab(): void {
    this.held = true;
    this.speed = 0;
    this.twirling = 0;
  }

  turn(by: number): void {
    this.angle += by;
  }

  /** Lâché avec un élan, en radians par seconde. */
  release(speed: number): void {
    this.held = false;
    this.speed = Math.max(-FASTEST, Math.min(FASTEST, speed));
  }

  advance(seconds: number): void {
    if (this.twirling > 0) {
      this.twirling = Math.max(0, this.twirling - seconds / TWIRL_SECONDS);
      this.angle = this.twirling === 0 ? 0 : -TURN * this.twirling ** 3;
    } else if (this.moving) {
      this.angle += this.speed * seconds;
      this.speed *= Math.exp(-seconds / GLIDE);
      if (Math.abs(this.speed) < 0.03) this.speed = 0;
    }
  }
}
