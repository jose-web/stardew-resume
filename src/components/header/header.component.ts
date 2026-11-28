import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { SaveGame } from '../../type/SaveGame';

const LANG_STORAGE_KEY = 'lang';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {

  public farmName = ''

  public username = ''

  public time = {
    day: 0,
    season: 0,
    year: 0
  }

  public money = 0

  public goldenWalnuts = 0

  public season = ['Spring', 'Summer', 'Fall', 'Winter']

  public readonly langs = ['es', 'en']

  public navLinks = [
    { path: '/game-info', label: 'NAV.GAME_INFO' },
    { path: '/social', label: 'NAV.SOCIAL' },
    { path: '/items', label: 'NAV.ITEMS' },
    { path: '/ginger-island', label: 'NAV.GINGER_ISLAND' },
    { path: '/skull-cavern', label: 'NAV.SKULL_CAVERN' },
    { path: '/perfection', label: 'NAV.PERFECTION' },
  ]

  constructor(
    private router: Router,
    public translate: TranslateService,
  ) {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    const lang = stored ?? 'es';
    this.translate.addLangs(['es', 'en']);
    this.translate.setFallbackLang('es');
    this.translate.use(lang);
    document.documentElement.lang = lang;
  }

  ngOnInit() {
    const raw = sessionStorage.getItem("saveGames");
    if (!raw) return;

    let info: SaveGame = JSON.parse(raw).SaveGame
    this.farmName = info.player.farmName
    this.username = info.player.name
    this.money = Number(info.player.money)
    this.time.day = Number(info.player.dayOfMonthForSaveGame)
    this.time.season = Number(info.player.seasonForSaveGame)
    this.time.year = Number(info.player.yearForSaveGame)
    this.goldenWalnuts = Number(info.goldenWalnuts)
  }

  get currentLang(): string {
    return this.translate.getCurrentLang();
  }

  formatNumber(value: number): string {
    return value.toLocaleString(this.currentLang === 'en' ? 'en-US' : 'es-ES');
  }

  setLang(lang: string) {
    this.translate.use(lang);
    localStorage.setItem(LANG_STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }
}
