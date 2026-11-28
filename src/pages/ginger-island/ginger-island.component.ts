import { Component, OnInit } from '@angular/core';
import { GoldenWalnutReport, SaveGameService, WalnutStatus } from '../../services/save-game.service';
import {
  JOJA_PARROT_COST_PER_WALNUT, QI_WALNUT_ROOM_REQUIREMENT, WALNUT_AREAS, WalnutArea,
} from '../../services/golden-walnut-data';

interface AreaGroup {
  area: WalnutArea;
  found: number;
  total: number;
  sources: WalnutStatus[];
}

@Component({
  selector: 'app-ginger-island',
  templateUrl: './ginger-island.component.html',
  styleUrl: './ginger-island.component.scss',
})
export class GingerIslandComponent implements OnInit {

  public report: GoldenWalnutReport | null = null;
  public areas: AreaGroup[] = [];
  public showFound = false;
  /** Zona desplegada en la guía (acordeón); null = todas cerradas. */
  public openArea: WalnutArea | null = null;

  public readonly qiRoomRequirement = QI_WALNUT_ROOM_REQUIREMENT;
  public readonly costPerWalnut = JOJA_PARROT_COST_PER_WALNUT;

  constructor(private saveGame: SaveGameService) { }

  ngOnInit() {
    this.report = this.saveGame.getGoldenWalnutReport();
    if (!this.report) return;

    const sources = this.report.sources;
    this.areas = WALNUT_AREAS.map(area => {
      const inArea = sources.filter(source => source.area === area);
      return {
        area,
        found: inArea.reduce((sum, source) => sum + source.found, 0),
        total: inArea.reduce((sum, source) => sum + source.count, 0),
        sources: inArea,
      };
    });
    this.openArea = this.areas.find(group => group.found < group.total)?.area ?? null;
  }

  toggleArea(area: WalnutArea) {
    this.openArea = this.openArea === area ? null : area;
  }

  get foundPercent(): number {
    return this.report ? this.report.found / this.report.total * 100 : 0;
  }

  /** Walnuts the game says you found that no tracker accounts for (or vice versa). */
  get trackerMismatch(): number {
    if (!this.report) return 0;
    const tracked = this.report.sources.reduce((sum, source) => sum + source.found, 0);
    return this.report.found - tracked;
  }

  get upgradesCostLeft(): number {
    return this.report?.upgrades.filter(u => !u.unlocked).reduce((sum, u) => sum + u.cost, 0) ?? 0;
  }

  get upgradesUnlocked(): number {
    return this.report?.upgrades.filter(u => u.unlocked).length ?? 0;
  }

  get canAffordParrot(): boolean {
    return !!this.report && this.report.money >= this.report.jojaParrotCost;
  }

  visibleSources(group: AreaGroup): WalnutStatus[] {
    return this.showFound ? group.sources : group.sources.filter(source => source.missing > 0);
  }
}
