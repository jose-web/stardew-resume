import { Component } from '@angular/core';
import { FriendshipDataItem, Quest, SaveGame } from '../../type/SaveGame';
import { SaveGameService } from '../../services/save-game.service';

@Component({
  templateUrl: './social.component.html',
  styleUrl: './social.component.scss',
})
export class SocialComponent {

  public quests: Quest[] = []
  public social: FriendshipDataItem[] = []

  constructor(private saveGame: SaveGameService) {}

  ngOnInit() {
    const raw = sessionStorage.getItem("saveGames");
    if (!raw) return;

    // A single <Quest>/<item> comes out of xml2json as an object (and none as ""), not an array.
    let info: SaveGame = JSON.parse(raw).SaveGame
    this.quests = this.saveGame.toArray(info.player?.questLog?.Quest).filter(quest => typeof quest === 'object')
    this.social = this.saveGame.toArray(info.player?.friendshipData?.item).filter(friend => typeof friend === 'object')
  }
}
