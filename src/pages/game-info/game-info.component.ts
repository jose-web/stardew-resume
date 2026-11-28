import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FriendshipDataItem, Quest, SaveGame } from '../../type/SaveGame';
import { MapPopupService } from '../../services/map-popup.service';
import { SaveGameService } from '../../services/save-game.service';

@Component({
  selector: 'app-game-info',
  templateUrl: './game-info.component.html',
  styleUrl: './game-info.component.scss',
})
export class GameInfoComponent {

  public quests: Quest[] = []
  public social: FriendshipDataItem[] = []

  constructor(
    private router: Router,
    private popupService: MapPopupService,
    private saveGame: SaveGameService,
  ) {

  }

  openFarmMap() {
    this.popupService.openLocation('Farm');
  }

  ngOnInit() {
    const raw = sessionStorage.getItem("saveGames");
    if (!raw) return;

    // A single <Quest>/<item> comes out of xml2json as an object (and none as ""), not an array.
    let info: SaveGame = JSON.parse(raw).SaveGame
    this.quests = this.saveGame.toArray(info.player?.questLog?.Quest).filter(quest => typeof quest === 'object')
    this.social = this.saveGame.toArray(info.player?.friendshipData?.item).filter(friend => typeof friend === 'object')
  }
}
