import { CoupGame } from './game.js';

console.log('=== STARTING AUTOMATED COUP SIMULATION TEST ===');

let game;
let gameFinished = false;
let checkTimeout = null;

// The test callback that runs on every game update
function onStateUpdate(roomCode) {
  const currentState = game.state;
  console.log(`[STATE UPDATE] Room: ${roomCode} | State: ${currentState} | Active Turn: Player ${game.turnIndex} (${game.getCurrentPlayer()?.name})`);
  
  // Rule verification: Card integrity check
  // The total number of cards in the deck + all player cards (alive or dead) MUST equal 15.
  if (currentState !== 'LOBBY') {
    const deckCount = game.deck.length;
    const playerCardsCount = game.players.reduce((sum, p) => sum + p.cards.length, 0);
    const totalCards = deckCount + playerCardsCount;

    // If we are in the middle of a Jester exchange, 2 cards are temporarily popped in transition
    const expectedTotal = game.state === 'EXCHANGE_CHOICE' ? 13 : 15;

    if (totalCards !== expectedTotal) {
      console.error(`❌ CARD INTEGRITY FAILURE! Total cards = ${totalCards} (expected ${expectedTotal}). Deck: ${deckCount}, Players: ${playerCardsCount}`);
      process.exit(1);
    }
  }

  // Print the last log entry to show what happened
  if (game.actionLog.length > 0) {
    console.log(`   └─ LOG: ${game.actionLog[game.actionLog.length - 1]}`);
  }

  if (currentState === 'GAME_OVER') {
    gameFinished = true;
    clearTimeout(checkTimeout);
    
    // Verify winner
    const alivePlayers = game.getAlivePlayers();
    if (alivePlayers.length !== 1) {
      console.error(`❌ WINNER VERIFICATION FAILURE! Found ${alivePlayers.length} alive players:`, alivePlayers.map(p => p.name));
      process.exit(1);
    }
    
    console.log(`\n✅ TEST SUCCESSFUL! Winner: ${alivePlayers[0].name}`);
    console.log(`🏆 Coins collected by winner: ${alivePlayers[0].coins}`);
    console.log(`🎉 Total turn actions logged: ${game.actionLog.length}`);
    
    console.log('Testing resetToLobby...');
    game.resetToLobby();
    console.log(`State after reset: ${game.state}`);
    if (game.state !== 'LOBBY') {
      console.error('❌ RESET TO LOBBY FAILURE!');
      process.exit(1);
    }
    console.log('✅ resetToLobby works perfectly!');
    process.exit(0);
  }
}

// Instantiate the game
game = new CoupGame('TEST', onStateUpdate);
game.botDelay = 5; // Fast simulation

// Add 4 bots
console.log('Adding 4 bots to lobby...');
game.addPlayer('bot_1', 'Bot Duke', true);
game.addPlayer('bot_2', 'Bot Captain', true);
game.addPlayer('bot_3', 'Bot Assassin', true);
game.addPlayer('bot_4', 'Bot Jester', true);

// Verify lobby state
if (game.players.length !== 4) {
  console.error(`❌ LOBBY SIZE FAILURE! Expected 4 players, got ${game.players.length}`);
  process.exit(1);
}

console.log('Starting the game...');
const started = game.start();

if (!started) {
  console.error('❌ GAME START FAILURE!');
  process.exit(1);
}

// Fail-safe timeout: if game isn't finished in 45 seconds, assume it is deadlocked and fail the test.
checkTimeout = setTimeout(() => {
  if (!gameFinished) {
    console.error('\n❌ TEST TIMEOUT FAILURE! Game took too long or deadlocked.');
    process.exit(1);
  }
}, 45000);
