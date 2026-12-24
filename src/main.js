// Entry point: the Phaser game configuration and nothing else. Gameplay lives
// in scenes under src/scenes/.

import { MenuScene } from './scenes/MenuScene.js';
import { CreatePlayerScene } from './scenes/CreatePlayerScene.js';
import { PlayerCareerScene } from './scenes/PlayerCareerScene.js';
import { CoachSetupScene } from './scenes/CoachSetupScene.js';
import { CoachCareerScene } from './scenes/CoachCareerScene.js';
import { GameResultScene } from './scenes/GameResultScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { themeValue } from './theme.js';

// On window so the running game can be inspected from outside the module graph.
window.game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'stage',
  backgroundColor: themeValue('--bg'),
  pixelArt: true,

  scale: {
    // The panel can be any shape, a phone's or a wide window's, and can change
    // size, so the game fills whatever it is given rather than assuming a
    // fixed resolution.
    // Scenes read this.scale.gameSize instead of hardcoding width and height.
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },

  // No physics is needed for the management simulation; gravity stays zero.
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false
    }
  },

  input: {
    // Phaser tracks one pointer by default, which silently breaks multi-touch
    // input; keep three active pointers.
    activePointers: 3
  },

  scene: [MenuScene, CreatePlayerScene, PlayerCareerScene, CoachSetupScene, CoachCareerScene, GameResultScene, SettingsScene]
});
