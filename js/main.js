import { Game } from './game.js';
import { loadSnapshot } from './systems/save.js';
import { hydratePlayer } from './core/player.js';
import { AccountUI } from './ui/account-ui.js';
import { setRandomSeed } from './utils.js';

// Geliştirici parametreleri: ?debug=1 · ?seed=1234 · ?scene=forest
const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
if (seedParam) setRandomSeed(seedParam);

function boot() {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  window.pixelRealm = game;

  // Oyuna girmeden önce hesap oluşturulur veya giriş yapılır.
  const account = new AccountUI({
    onAuthed: () => {
      const snapshot = loadSnapshot();
      if (snapshot) {
        const player = hydratePlayer(snapshot);
        if (player) {
          game.start(player, Array.isArray(snapshot.listings) ? snapshot.listings : [], { market: snapshot.market });
          return;
        }
      }
      game.showCreation();
    },
  });
  account.show();
}

boot();
