import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FriendshipDataItem, Quest, SaveGame } from '../../type/SaveGame';
import { MapPopupService } from '../../services/map-popup.service';
import { SaveGameService } from '../../services/save-game.service';

const REPO_API = 'https://api.github.com/repos/jose-web/stardew-resume';
const NOTE_ROTATIONS = [-2, 1.5, -1, 1];

@Component({
  selector: 'app-game-info',
  templateUrl: './game-info.component.html',
  styleUrl: './game-info.component.scss',
})
export class GameInfoComponent implements OnInit {

  private readonly http = inject(HttpClient);
  private readonly popupService = inject(MapPopupService);
  private readonly saveGame = inject(SaveGameService);

  public quests: Quest[] = []
  public social: FriendshipDataItem[] = []
  public maxedFriends = 0

  /** Estrellas del repo; null hasta que responde la API (o si falla). */
  public readonly stars = signal<number | null>(null);

  ngOnInit() {
    this.loadStars();

    const raw = sessionStorage.getItem("saveGames");
    if (!raw) return;

    // A single <Quest>/<item> comes out of xml2json as an object (and none as ""), not an array.
    let info: SaveGame = JSON.parse(raw).SaveGame
    this.quests = this.saveGame.toArray(info.player?.questLog?.Quest).filter(quest => typeof quest === 'object')
    this.social = this.saveGame.toArray(info.player?.friendshipData?.item).filter(friend => typeof friend === 'object')
    this.maxedFriends = this.social.filter(friend => this.hearts(friend) === 10).length
  }

  openFarmMap() {
    this.popupService.openLocation('Farm');
  }

  hearts(friend: FriendshipDataItem): number {
    return this.saveGame.friendshipHearts(friend.value?.Friendship?.Points);
  }

  noteRotation(index: number): string {
    return `rotate(${NOTE_ROTATIONS[index % NOTE_ROTATIONS.length]}deg)`;
  }

  moneyReward(quest: Quest): number {
    return Number(quest.moneyReward ?? 0);
  }

  private loadStars() {
    this.http.get<{ stargazers_count: number }>(REPO_API).subscribe({
      next: repo => this.stars.set(repo.stargazers_count),
      error: () => this.stars.set(null),
    });
  }
}
