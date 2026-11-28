import { Component, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { ProgressService, SkullCavernReport } from '../../services/progress.service';

interface Marker {
  label: string;
  params?: Record<string, number>;
  /** Posición en el pozo, en %. */
  top: number;
  qi?: boolean;
}

@Component({
  selector: 'app-skull-cavern',
  templateUrl: './skull-cavern.component.html',
})
export class SkullCavernComponent {

  private readonly progress = inject(ProgressService);
  private readonly translate = inject(TranslateService);

  public readonly report: SkullCavernReport | null = this.progress.getSkullCavern();

  /** Profundidad que representa el pozo completo: al menos 150, y siempre por encima del récord. */
  public readonly scale = Math.max(150, Math.ceil(((this.report?.deepestFloor ?? 0) * 1.2) / 50) * 50);

  public readonly markers: Marker[] = [25, 50, 100, 150, 200, 300, 500]
    .filter(floor => floor < this.scale && Math.abs(floor - (this.report?.deepestFloor ?? -99)) > this.scale * 0.06)
    .map(floor => ({ label: 'SKULL_CAVERN.FLOOR', params: { n: floor }, top: floor / this.scale * 100, qi: floor === 25 }));

  public readonly recordTop = (this.report?.deepestFloor ?? 0) / this.scale * 100;

  public readonly milestones = this.report ? [
    { label: 'SKULL_CAVERN.MILESTONE.KEY', done: this.report.hasSkullKey },
    { label: 'SKULL_CAVERN.MILESTONE.DOOR', done: this.report.doorUnlocked },
    { label: 'SKULL_CAVERN.MILESTONE.QI', done: this.report.qiChallengeComplete },
    { label: 'SKULL_CAVERN.MILESTONE.FLOOR_100', done: this.report.deepestFloor >= 100 },
  ] : [];

  public readonly stats = this.report ? ([
    ['iridiumFound', '#A56BD8'], ['prismaticShardsFound', '#6FE3FF'], ['diamondsFound', '#FFFFFF'],
    ['geodesCracked', '#E8C27A'], ['rocksCrushed', '#8C3A1E'], ['staircasesCrafted', '#C98A4B'],
    ['bombsCrafted', '#FF7A2A'], ['monstersKilled', '#D8304A'], ['timesUnconscious', '#D9BF94'],
  ] as const).map(([key, color]) => ({ key, color, value: this.report!.stats[key] })) : [];

  public readonly beastTotal = this.report?.monsters.reduce((sum, m) => sum + m.kills, 0) ?? 0;

  public readonly guildLeft = (this.report?.monsters ?? [])
    .filter(m => m.goal && m.goal.done < m.goal.target)
    .map(m => ({ id: m.id, left: m.goal!.target - m.goal!.done }));

  format(value: number): string {
    return value.toLocaleString(this.translate.getCurrentLang() === 'en' ? 'en-US' : 'es-ES');
  }

  goalPercent(done: number, target: number): number {
    return Math.min(100, done / target * 100);
  }
}
