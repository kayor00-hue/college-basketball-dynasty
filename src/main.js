// Entry point: the Phaser game configuration and nothing else. Gameplay lives
// in scenes under src/scenes/.

import { MenuScene } from './scenes/MenuScene.js';
import { CreatePlayerScene } from './scenes/CreatePlayerScene.js';
import { PlayerCareerScene } from './scenes/PlayerCareerScene.js';
import { CoachSetupScene } from './scenes/CoachSetupScene.js';
import { CoachCareerScene } from './scenes/CoachCareerScene.js';
import { HighlightsScene } from './scenes/HighlightsScene.js';
import { GameResultScene } from './scenes/GameResultScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { AwardsScene } from './scenes/AwardsScene.js';
import { CareerDecisionScene } from './scenes/CareerDecisionScene.js';
import { themeValue } from './theme.js';
import { RENDER_SCALE } from './ui.js';

const stage = document.getElementById('stage');
const getRenderSize = () => ({
  width: Math.max(1, Math.round((stage.clientWidth || window.innerWidth) * RENDER_SCALE)),
  height: Math.max(1, Math.round((stage.clientHeight || window.innerHeight) * RENDER_SCALE))
});
const initialRenderSize = getRenderSize();

// On window so the running game can be inspected from outside the module graph.
window.game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'stage',
  backgroundColor: themeValue('--bg'),
  pixelArt: true,
  roundPixels: true,

  scale: {
    // Render at the device's pixel density; scenes convert back to logical
    // coordinates so the layout keeps the same size on screen.
    parent: stage,
    mode: Phaser.Scale.FIT,
    width: initialRenderSize.width,
    height: initialRenderSize.height,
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

  scene: [MenuScene, CreatePlayerScene, PlayerCareerScene, CoachSetupScene, CoachCareerScene, HighlightsScene, GameResultScene, SettingsScene, AwardsScene, CareerDecisionScene]
});

window.addEventListener('resize', () => {
  const size = getRenderSize();
  const current = window.game.scale.gameSize;
  if (current.width !== size.width || current.height !== size.height) {
    window.game.scale.setGameSize(size.width, size.height);
  }
});
