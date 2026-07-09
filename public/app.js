import { getCardSvg, getCardBackSvg, getCoinSvg } from './card_art.js';

// Connect to Socket server
const socket = io();

// State variables
let localState = {
  roomCode: null,
  playerName: null,
  gameState: null,
  isMyTurn: false,
  targetSelectionMode: null, // 'steal', 'assassinate', 'coup'
  selectedExchangeIndices: [],
  timerInterval: null,
  myCoins: 0
};

// ==========================================
// AUDIO SYNTHESIZER (Web Audio API)
// ==========================================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

class AmbientBGM {
  constructor() {
    this.isPlaying = false;
    this.nextNoteTime = 0;
    this.timerId = null;
    // Gentle renaissance lute arpeggios (A minor, E minor, F major, G6)
    this.chords = [
      [110.00, 220.00, 261.63, 329.63, 392.00], // Am7: A2, A3, C4, E4, G4
      [82.41, 164.81, 196.00, 246.94, 293.66],  // Em7: E2, E3, G3, B3, D4
      [87.31, 174.61, 220.00, 261.63, 329.63],  // Fmaj7: F2, F3, A3, C4, E4
      [98.00, 196.00, 246.94, 293.66, 329.63]   // G6: G2, G3, B3, D4, E4
    ];
    this.currentChordIndex = 0;
    this.notePattern = [0, 2, 1, 3, 2, 4, 3, 1]; // Arpeggio fingerpicking pattern
    this.currentPatternStep = 0;
    this.tempo = 240; // 240ms between notes (slow and relaxing)
  }

  start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.nextNoteTime = audioCtx.currentTime;
    this.scheduler();
  }

  stop() {
    this.isPlaying = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  playLutePluck(freq, time) {
    if (!this.isPlaying) return;
    
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc.type = 'triangle'; // Warm, wooden acoustic sound
    osc.frequency.setValueAtTime(freq, time);
    
    // Very quiet, gentle background ambiance
    const baseVolume = 0.015; 
    gainNode.gain.setValueAtTime(0, time);
    gainNode.gain.linearRampToValueAtTime(baseVolume, time + 0.05); // Soft attack
    gainNode.gain.exponentialRampToValueAtTime(0.0001, time + 1.5);  // Classical long decay
    
    osc.start(time);
    osc.stop(time + 1.6);
  }

  scheduler() {
    while (this.nextNoteTime < audioCtx.currentTime + 0.1) {
      const chord = this.chords[this.currentChordIndex];
      const noteIndex = this.notePattern[this.currentPatternStep];
      const freq = chord[noteIndex];
      
      this.playLutePluck(freq, this.nextNoteTime);
      
      this.nextNoteTime += this.tempo / 1000;
      this.currentPatternStep = (this.currentPatternStep + 1) % this.notePattern.length;
      
      if (this.currentPatternStep === 0) {
        this.currentChordIndex = (this.currentChordIndex + 1) % this.chords.length;
      }
    }
    
    if (this.isPlaying) {
      this.timerId = setTimeout(() => this.scheduler(), 30);
    }
  }
}

const bgm = new AmbientBGM();
let bgmEnabled = true;

// Mute/Unmute toggle event listener
const btnAudioToggle = document.getElementById('btn-audio-toggle');
if (btnAudioToggle) {
  btnAudioToggle.addEventListener('click', (e) => {
    e.stopPropagation(); // Avoid triggering window click resume
    playSound('click');
    bgmEnabled = !bgmEnabled;
    
    if (bgmEnabled) {
      btnAudioToggle.innerText = '🔊 MUSIC ON';
      btnAudioToggle.classList.remove('btn-danger');
      btnAudioToggle.classList.add('btn-secondary');
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      bgm.start();
    } else {
      btnAudioToggle.innerText = '🔈 MUSIC OFF';
      btnAudioToggle.classList.add('btn-danger');
      btnAudioToggle.classList.remove('btn-secondary');
      bgm.stop();
    }
  });
}

// Start BGM on first user click anywhere on page (browser policy compliance)
window.addEventListener('click', () => {
  if (bgmEnabled) {
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    bgm.start();
  }
}, { once: true });

function playSound(type) {
  try {
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    const now = audioCtx.currentTime;
    
    switch(type) {
      case 'coin':
        // Double-ping gold coin sound
        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77, now); // B5
        osc.frequency.setValueAtTime(1318.51, now + 0.08); // E6
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
        break;
        
      case 'click':
        // Physical card linen/wood tap sound
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        
        // Base low body thump
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.04);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        
        // High click transient
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(1500, now);
        osc2.frequency.exponentialRampToValueAtTime(600, now + 0.01);
        gain2.gain.setValueAtTime(0.05, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
        
        osc.start(now);
        osc.stop(now + 0.04);
        osc2.start(now);
        osc2.stop(now + 0.015);
        break;
        
      case 'challenge':
        // High tension low pitch siren alert
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(250, now + 0.15);
        osc.frequency.linearRampToValueAtTime(150, now + 0.3);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
        break;
        
      case 'elimination':
        // White noise drop / power down
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.6);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);
        break;
        
      case 'victory':
        // Celebratory arpeggio
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
          const oscNode = audioCtx.createOscillator();
          const gainNode = audioCtx.createGain();
          oscNode.connect(gainNode);
          gainNode.connect(audioCtx.destination);
          
          oscNode.type = 'sine';
          oscNode.frequency.setValueAtTime(freq, now + idx * 0.1);
          gainNode.gain.setValueAtTime(0.15, now + idx * 0.1);
          gainNode.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.1 + 0.3);
          
          oscNode.start(now + idx * 0.1);
          oscNode.stop(now + idx * 0.1 + 0.3);
        });
        break;
    }
  } catch(e) {
    console.error('Audio synthesis failed', e);
  }
}

// ==========================================
// TOAST NOTIFICATIONS
// ==========================================
const notificationEl = document.getElementById('notification');
function showToast(message, type = 'info') {
  notificationEl.innerText = message;
  notificationEl.className = `notification-toast show ${type}`;
  setTimeout(() => {
    notificationEl.classList.remove('show');
  }, 4000);
}

// ==========================================
// DOM ROUTING (SCREENS)
// ==========================================
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(el => {
    el.classList.remove('active');
  });
  const activeEl = document.getElementById(screenId);
  if (activeEl) activeEl.classList.add('active');
}

// ==========================================
// INITIAL LOBBY ACTIONS
// ==========================================
const nameInput = document.getElementById('player-name');
const btnCreate = document.getElementById('btn-create');
const btnJoin = document.getElementById('btn-join');
const roomCodeInput = document.getElementById('room-code-input');

// Create Room
btnCreate.addEventListener('click', () => {
  const name = nameInput.value.trim();
  if (!name) {
    showToast('Codename required.', 'danger');
    return;
  }
  playSound('click');
  localState.playerName = name;
  socket.emit('join_room', { roomCode: null, playerName: name });
});

// Join Room
btnJoin.addEventListener('click', () => {
  const name = nameInput.value.trim();
  const code = roomCodeInput.value.trim().toUpperCase();
  if (!name) {
    showToast('Codename required.', 'danger');
    return;
  }
  if (code.length !== 4) {
    showToast('Enter valid 4-character Room Code.', 'danger');
    return;
  }
  playSound('click');
  localState.playerName = name;
  socket.emit('join_room', { roomCode: code, playerName: name });
});

// ==========================================
// ROOM LOBBY WAITING SCREEN ACTIONS
// ==========================================
const btnAddBot = document.getElementById('btn-add-bot');
const btnStartGame = document.getElementById('btn-start');
const btnLeaveLobby = document.getElementById('btn-leave-lobby');

btnAddBot.addEventListener('click', () => {
  playSound('click');
  socket.emit('add_bot');
});

btnStartGame.addEventListener('click', () => {
  playSound('click');
  const thinkTime = parseInt(document.getElementById('setting-think-time').value, 10);
  const startingCoins = parseInt(document.getElementById('setting-starting-coins').value, 10);
  const botBluffRate = parseFloat(document.getElementById('setting-bluff-rate').value);
  
  socket.emit('start_game', {
    settings: {
      thinkTime,
      startingCoins,
      botBluffRate
    }
  });
});

btnLeaveLobby.addEventListener('click', () => {
  playSound('click');
  window.location.reload();
});

// Return to Lobby after Game Over
const btnReturnLobby = document.getElementById('btn-return-lobby');
if (btnReturnLobby) {
  console.log('[CLIENT] btn-return-lobby element found, binding listener');
  btnReturnLobby.addEventListener('click', () => {
    console.log('[CLIENT] btn-return-lobby clicked, emitting return_to_lobby');
    playSound('click');
    socket.emit('return_to_lobby');
  });
} else {
  console.error('[CLIENT] btn-return-lobby element NOT found in DOM!');
}

// ==========================================
// GAME SCREEN ACTIONS
// ==========================================
const btnLeaveGame = document.getElementById('btn-leave-game');
btnLeaveGame.addEventListener('click', () => {
  playSound('click');
  window.location.reload();
});

// Action selection panel click routing
const actionButtonsGrid = document.getElementById('action-buttons-grid');
actionButtonsGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn-action');
  console.log('[CLIENT] Action click detected! Button:', btn, 'Grid disabled class:', actionButtonsGrid.classList.contains('disabled'));
  if (!btn || actionButtonsGrid.classList.contains('disabled')) return;
  
  const actionName = btn.dataset.action;
  
  // 1. Force Coup Rule Check (Must Coup if coins >= 10)
  if (localState.myCoins >= 10 && actionName !== 'coup') {
    playSound('click');
    showToast('You have 10 or more coins! You are forced to COUP.', 'warning');
    return;
  }

  // 2. Coin requirement check
  if (actionName === 'coup' && localState.myCoins < 7) {
    playSound('click');
    showToast('Not enough coins! You need 💰 7 coins to Coup.', 'danger');
    return;
  }
  if (actionName === 'assassinate' && localState.myCoins < 3) {
    playSound('click');
    showToast('Not enough coins! You need 💰 3 coins to assassinate.', 'danger');
    return;
  }
  
  playSound('click');
  
  if (actionName === 'income' || actionName === 'foreign_aid' || actionName === 'exchange') {
    socket.emit('declare_action', { actionName, targetId: null });
  } else if (actionName === 'coup') {
    initiateTargetSelection('coup');
  } else if (actionName === 'steal') {
    initiateTargetSelection('steal');
  } else if (actionName === 'assassinate') {
    initiateTargetSelection('assassinate');
  } else if (actionName === 'tax') {
    socket.emit('declare_action', { actionName: 'tax', targetId: null });
  }
});

// Cancel target mode if user clicks anywhere else
document.addEventListener('click', (e) => {
  if (localState.targetSelectionMode && !e.target.closest('.opponent-card') && !e.target.closest('.actions-panel')) {
    cancelTargetSelection();
  }
});

// Activate target selection
function initiateTargetSelection(actionType) {
  localState.targetSelectionMode = actionType;
  showToast(`Select an opponent to ${actionType.toUpperCase()}`, 'info');
  
  // Highlight other alive players
  document.querySelectorAll('.opponent-card').forEach(el => {
    if (!el.classList.contains('is-dead')) {
      el.classList.add('is-targetable');
    }
  });
}

function cancelTargetSelection() {
  localState.targetSelectionMode = null;
  document.querySelectorAll('.opponent-card').forEach(el => {
    el.classList.remove('is-targetable');
  });
}

// Opponent card chip selection click
function handleOpponentClick(targetId) {
  if (!localState.targetSelectionMode) return;
  
  playSound('click');
  const actionName = localState.targetSelectionMode;
  cancelTargetSelection();
  
  socket.emit('declare_action', { actionName, targetId });
}

// Hover description popup panel
const actionDescPopup = document.createElement('div');
actionDescPopup.className = 'action-desc-popup';
document.body.appendChild(actionDescPopup);

document.querySelectorAll('.btn-action').forEach(btn => {
  btn.addEventListener('mouseenter', (e) => {
    actionDescPopup.innerText = btn.dataset.desc;
    actionDescPopup.classList.add('show');
  });
  btn.addEventListener('mouseleave', () => {
    actionDescPopup.classList.remove('show');
  });
});

// ==========================================
// DECISION BANNERS & MODALS RENDER
// ==========================================
const decisionOverlay = document.getElementById('decision-overlay');
const decisionTitle = document.getElementById('decision-title');
const decisionDescription = document.getElementById('decision-description');
const decisionOptions = document.getElementById('decision-options');
const decisionTimerBar = document.getElementById('decision-timer-bar');

function renderDecisionOverlay(state) {
  const myPlayer = state.players.find(p => p.name === localState.playerName);
  const isDead = !myPlayer || myPlayer.cards.every(c => c.isDead);
  if (isDead) {
    decisionOverlay.classList.add('hidden');
    return;
  }

  // If we need to choose influence loss
  if (state.state === 'INFLUENCE_LOSS' && state.influenceLoss.playerName === localState.playerName) {
    decisionOverlay.classList.remove('hidden');
    decisionTitle.innerText = 'INFLUENCE ELIMINATION REQUIRED';
    decisionDescription.innerText = `You must eliminate one of your influence cards due to: ${state.influenceLoss.reason}`;
    decisionOptions.innerHTML = '';
    
    // Timer bar is not active during manual card choice
    decisionTimerBar.style.width = '0%';
    
    // Hand card selections are handled by clicking the cards directly in our dashboard
    // We explain this in the panel
    const infoText = document.createElement('div');
    infoText.style.color = 'var(--danger-red)';
    infoText.style.fontWeight = 'bold';
    infoText.innerText = 'CLICK ON ONE OF YOUR CARD CHIPS BELOW TO ELIMINATE IT';
    decisionOptions.appendChild(infoText);
    
    playSound('elimination');
    return;
  }

  // If we are challenged and need to prove truth
  if (state.state === 'CHALLENGE_REVEAL' && state.challenge.challengedName === localState.playerName) {
    decisionOverlay.classList.remove('hidden');
    decisionTitle.innerText = 'CHALLENGED!';
    decisionDescription.innerText = `Prove you have a ${state.challenge.targetCharacter} or lose an influence!`;
    decisionOptions.innerHTML = '';
    decisionTimerBar.style.width = '0%';
    
    const infoText = document.createElement('div');
    infoText.style.color = 'var(--danger-red)';
    infoText.style.fontWeight = 'bold';
    infoText.innerText = 'CLICK A CARD IN YOUR HAND TO PROVE TRUTH (OR DISCARD IF BLUFFING)';
    decisionOptions.appendChild(infoText);
    
    playSound('challenge');
    return;
  }

  // Response windows (ACTION_DECLARED or COUNTERACTION_DECLARED)
  if (state.state === 'ACTION_DECLARED' || state.state === 'COUNTERACTION_DECLARED') {
    const activePlayerName = state.players[state.turnIndex].name;
    
    // Don't show modal to the actor of the current declaration
    const amActor = activePlayerName === localState.playerName;
    const amBlocker = state.pendingCounteraction && state.pendingCounteraction.sourceName === localState.playerName;

    // Check if I have already responded to this phase
    const hasAlreadyResponded = myPlayer && myPlayer.hasResponded;

    // Hide for active player during action phase, hide for blocker during block phase, or if already responded
    const shouldHide = (state.state === 'ACTION_DECLARED' && amActor) || 
                       (state.state === 'COUNTERACTION_DECLARED' && amBlocker) ||
                       hasAlreadyResponded;

    if (shouldHide) {
      decisionOverlay.classList.add('hidden');
      return;
    }

    // Set descriptions
    decisionOverlay.classList.remove('hidden');
    decisionOptions.innerHTML = '';

    if (state.state === 'ACTION_DECLARED') {
      const act = state.pendingAction;
      decisionTitle.innerText = 'ACTION INTRUSION';
      
      let desc = `${act.sourceName} declared ${act.name.toUpperCase()}`;
      if (act.targetName) desc += ` targeting ${act.targetName}`;
      if (act.claimedCharacter) desc += ` (Claims ${act.claimedCharacter})`;
      decisionDescription.innerText = desc;

      // Draw response buttons
      // 1. Challenge option (always if character claimed)
      if (act.claimedCharacter) {
        addButton('CHALLENGE BLUFF', 'challenge', 'btn-danger');
      }

      // 2. Block options (if targeted or foreign aid)
      const targetMe = act.targetName === localState.playerName;
      if (act.name === 'foreign_aid') {
        addButton('BLOCK (CLAIM DUKE)', 'block_duke', 'btn-secondary');
      } else if (act.name === 'steal' && targetMe) {
        addButton('BLOCK (CLAIM CAPTAIN)', 'block_captain', 'btn-secondary');
        addButton('BLOCK (CLAIM JESTER)', 'block_jester', 'btn-secondary');
      } else if (act.name === 'assassinate' && targetMe) {
        addButton('BLOCK (CLAIM CONTESSA)', 'block_contessa', 'btn-secondary');
      }

      // 3. Allow option
      addButton('ALLOW / PASS', 'allow', 'btn-primary');

    } else if (state.state === 'COUNTERACTION_DECLARED') {
      const block = state.pendingCounteraction;
      decisionTitle.innerText = 'COUNTERACTION INTERCEPTED';
      decisionDescription.innerText = `${block.sourceName} blocked the action, claiming to have a ${block.claimedCharacter}.`;

      addButton('CHALLENGE BLOCK BLUFF', 'challenge', 'btn-danger');
      addButton('ALLOW / PASS', 'allow', 'btn-primary');
    }
    
    // Sync timer visual
    updateTimerBar(state.timerRemaining);
    return;
  }

  // Otherwise, hide
  decisionOverlay.classList.add('hidden');
}

function addButton(label, val, className) {
  const btn = document.createElement('button');
  btn.className = `btn ${className}`;
  btn.innerText = label;
  btn.addEventListener('click', () => {
    playSound('click');
    decisionOverlay.classList.add('hidden');
    if (localState.gameState === 'ACTION_DECLARED') {
      socket.emit('respond_action', { responseType: val });
    } else {
      socket.emit('respond_counteraction', { responseType: val });
    }
  });
  decisionOptions.appendChild(btn);
}

function updateTimerBar(remaining) {
  const max = 15;
  const pct = Math.max(0, Math.min(100, (remaining / max) * 100));
  decisionTimerBar.style.width = `${pct}%`;
  
  if (remaining <= 3 && remaining > 0) {
    decisionTimerBar.style.backgroundColor = 'var(--danger-red)';
  } else {
    decisionTimerBar.style.backgroundColor = 'var(--secondary-cyan)';
  }
}

// ==========================================
// JESTER EXCHANGE DIALOG RENDER
// ==========================================
const exchangeOverlay = document.getElementById('exchange-overlay');
const exchangeKeepCount = document.getElementById('exchange-keep-count');
const exchangeCardsContainer = document.getElementById('exchange-cards-container');
const btnConfirmExchange = document.getElementById('btn-confirm-exchange');

function renderExchangeOverlay(state) {
  if (state.state === 'EXCHANGE_CHOICE' && state.exchangeChoice) {
    exchangeOverlay.classList.remove('hidden');
    
    // Get count of how many cards we need to keep
    const myPlayer = state.players.find(p => p.name === localState.playerName);
    if (!myPlayer) return;
    const aliveCount = myPlayer.cards.filter(c => !c.isDead).length;
    exchangeKeepCount.innerText = aliveCount;
    
    exchangeCardsContainer.innerHTML = '';
    
    state.exchangeChoice.cards.forEach((cardVal, index) => {
      const cardWrapper = document.createElement('div');
      cardWrapper.className = 'exchange-card-wrapper';
      cardWrapper.dataset.index = index;
      cardWrapper.dataset.character = cardVal;
      
      const cardItem = document.createElement('div');
      cardItem.className = 'card-item';
      
      const cardInner = document.createElement('div');
      cardInner.className = 'card-inner';
      
      const cardFront = document.createElement('div');
      cardFront.className = `card-front ${cardVal.toLowerCase()}`;
      cardFront.innerHTML = `
        <div class="card-character-name">${cardVal.toUpperCase()}</div>
        <div class="card-artwork">${getCardSvg(cardVal)}</div>
      `;
      
      cardInner.appendChild(cardFront);
      cardItem.appendChild(cardInner);
      cardWrapper.appendChild(cardItem);
      
      // Select click logic
      cardWrapper.addEventListener('click', () => {
        playSound('click');
        const isSelected = cardWrapper.classList.contains('selected');
        
        if (isSelected) {
          cardWrapper.classList.remove('selected');
          const idxOf = localState.selectedExchangeIndices.indexOf(cardVal);
          if (idxOf !== -1) localState.selectedExchangeIndices.splice(idxOf, 1);
        } else {
          if (localState.selectedExchangeIndices.length < aliveCount) {
            cardWrapper.classList.add('selected');
            localState.selectedExchangeIndices.push(cardVal);
          } else {
            showToast(`You can only keep ${aliveCount} cards!`, 'warning');
          }
        }
        
        btnConfirmExchange.disabled = localState.selectedExchangeIndices.length !== aliveCount;
      });
      
      exchangeCardsContainer.appendChild(cardWrapper);
    });
    
    // Confirm Exchange emitter
    btnConfirmExchange.onclick = () => {
      playSound('click');
      exchangeOverlay.classList.add('hidden');
      socket.emit('exchange_cards', { keptCards: localState.selectedExchangeIndices });
      localState.selectedExchangeIndices = [];
    };
    return;
  }
  
  exchangeOverlay.classList.add('hidden');
}

// ==========================================
// CENTRAL BOARD HUB RENDERER
// ==========================================
const displayRoomCode = document.getElementById('display-room-code');
const joinedCountDisplay = document.getElementById('joined-count');
const lobbyPlayersList = document.getElementById('lobby-players-list');
const gameRoomCodeDisplay = document.getElementById('game-room-code');
const turnBannerDisplay = document.getElementById('turn-banner');
const opponentsContainer = document.getElementById('opponents-container');
const treasuryCountDisplay = document.getElementById('treasury-count');
const deckCountDisplay = document.getElementById('deck-count');
const terminalLogs = document.getElementById('terminal-logs');
const myCardsContainer = document.getElementById('my-cards');

function renderGameState(state) {
  localState.gameState = state.state;
  
  // 1. Lobby Update Routing
  if (state.state === 'LOBBY') {
    showScreen('room-lobby-screen');
    displayRoomCode.innerText = state.roomCode;
    joinedCountDisplay.innerText = state.players.length;
    
    lobbyPlayersList.innerHTML = '';
    state.players.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = `lobby-player-row ${p.isBot ? 'is-bot' : ''} ${idx === 0 ? 'is-host' : ''}`;
      
      let tags = '';
      if (idx === 0) tags += `<span class="tag-label tag-host">HOST</span>`;
      if (p.isBot) tags += `<span class="tag-label tag-bot">BOT</span>`;
      
      row.innerHTML = `
        <div class="player-identity">
          <span class="player-avatar">👤</span>
          <span class="player-name">${p.name}</span>
        </div>
        <div class="player-tags">${tags}</div>
      `;
      lobbyPlayersList.appendChild(row);
    });
    
    // Show/hide host elements (only player 1 can start the game)
    const isHost = state.players[0].name === localState.playerName;
    btnStartGame.style.display = isHost ? 'block' : 'none';
    btnAddBot.style.display = isHost ? 'block' : 'none';

    const settingsPanel = document.getElementById('lobby-settings-panel');
    const settingsDisplay = document.getElementById('lobby-settings-display');

    if (isHost) {
      if (settingsPanel) settingsPanel.classList.remove('hidden');
      if (settingsDisplay) settingsDisplay.classList.add('hidden');
    } else {
      if (settingsPanel) settingsPanel.classList.add('hidden');
      if (settingsDisplay) settingsDisplay.classList.remove('hidden');
      
      // Update read-only settings for guest
      if (state.settings) {
        document.getElementById('display-think-time').innerText = state.settings.thinkTime === 0 ? 'Unlimited' : `${state.settings.thinkTime}s`;
        document.getElementById('display-starting-coins').innerText = state.settings.startingCoins;
        
        let bluffText = 'Moderate (40%)';
        if (state.settings.botBluffRate === 0.2) bluffText = 'Low (20%)';
        else if (state.settings.botBluffRate === 0.6) bluffText = 'High (60%)';
        document.getElementById('display-bluff-rate').innerText = bluffText;
      }
    }
    return;
  }

  // 2. Game Over State
  if (state.state === 'GAME_OVER') {
    showScreen('game-over-screen');
    const alive = state.players.find(p => p.cards.some(c => !c.isDead));
    document.getElementById('winner-banner').innerText = alive ? `${alive.name.toUpperCase()} IS THE LAST STANDING` : 'SYSTEM ERROR: NO AGENT DETECTED';
    playSound('victory');
    return;
  }

  // 3. Play Game State
  showScreen('game-screen');
  gameRoomCodeDisplay.innerText = state.roomCode;
  
  // Set active turn info
  const activePlayer = state.players[state.turnIndex];
  const amActive = activePlayer && activePlayer.name === localState.playerName;
  localState.isMyTurn = amActive;
  console.log(`[CLIENT] renderGameState state: ${state.state}, turnIndex: ${state.turnIndex}, localPlayerName: "${localState.playerName}", activePlayerName: "${activePlayer ? activePlayer.name : 'none'}", amActive: ${amActive}`);
  
  // Setup Banner text
  if (state.state === 'ACTION_DECLARED') {
    turnBannerDisplay.innerText = `VERIFYING CLAIM: ${state.pendingAction.sourceName.toUpperCase()} //`;
    turnBannerDisplay.style.color = 'var(--secondary-cyan)';
  } else if (state.state === 'COUNTERACTION_DECLARED') {
    turnBannerDisplay.innerText = `INTERCEPT PROPOSED BY ${state.pendingCounteraction.sourceName.toUpperCase()} //`;
    turnBannerDisplay.style.color = 'var(--jester-magenta)';
  } else if (state.state === 'CHALLENGE_REVEAL') {
    const challengedName = state.challenge.challengedName;
    turnBannerDisplay.innerText = `CHALLENGE: WAITING FOR ${challengedName ? challengedName.toUpperCase() : 'PLAYER'} REVEAL //`;
    turnBannerDisplay.style.color = 'var(--danger-red)';
  } else if (state.state === 'INFLUENCE_LOSS') {
    turnBannerDisplay.innerText = `LOSS OF INFLUENCE: ${state.influenceLoss.playerName.toUpperCase()} //`;
    turnBannerDisplay.style.color = 'var(--danger-red)';
  } else {
    turnBannerDisplay.innerText = amActive ? 'YOUR TURN: DECLARE ACTION //' : `WAITING FOR ${activePlayer.name.toUpperCase()} ACTIONS //`;
    turnBannerDisplay.style.color = amActive ? 'var(--secondary-cyan)' : 'var(--text-muted)';
  }

  // Update Action Bar state
  if (amActive && state.state === 'PLAYING') {
    actionButtonsGrid.classList.remove('disabled');
    const myPlayer = state.players.find(p => p.name === localState.playerName);
    if (!myPlayer) return;
    localState.myCoins = myPlayer.coins; // Save current coins in localState

    // Keep all action buttons enabled during your turn so they can be clicked for warning toasts
    document.querySelectorAll('.btn-action').forEach(btn => {
      btn.disabled = false;
      
      // Visually dim the ones you can't afford so it's intuitive
      const actionName = btn.dataset.action;
      let shouldDim = false;
      if (actionName === 'coup' && myPlayer.coins < 7) shouldDim = true;
      if (actionName === 'assassinate' && myPlayer.coins < 3) shouldDim = true;
      if (myPlayer.coins >= 10 && actionName !== 'coup') shouldDim = true;
      
      if (shouldDim) {
        btn.style.opacity = '0.5';
      } else {
        btn.style.opacity = '1';
      }
    });
  } else {
    actionButtonsGrid.classList.add('disabled');
  }

  // Center Metrics Update
  treasuryCountDisplay.innerText = state.players.reduce((acc, p) => acc + p.coins, 0); // Total coins in game - or let's just make Treasury reflect a pool. Actually, showing the total pool of coins is fine, or we can just make it show (50 - total player coins) to represent Treasury. Let's do (50 - sum of player coins).
  const sumCoins = state.players.reduce((acc, p) => acc + p.coins, 0);
  treasuryCountDisplay.innerText = Math.max(0, 50 - sumCoins);
  
  // Calculate remaining cards in deck. Total deck starts at 15.
  // Deck count = 15 - (alive cards of players + dead cards of players)
  // Which is 15 - (players.length * 2) = 15 - 2*P.
  // Wait, does Ambassador/Jester draw cards? During Jester, cards are drawn, but deck count update on server is pushed.
  // So we can calculate remaining cards from the server deck count directly.
  deckCountDisplay.innerText = state.exchangeChoice ? 11 - (state.players.length * 2) : 15 - (state.players.length * 2); 
  // Better: just let the server send the deck count or a placeholder. In our game.js class, we have deck.length. Let's make sure it shows a realistic count. We didn't send deck.length in getSanitizedState. Let's calculate: 15 - (all cards in hands: alive or dead).
  // Total cards in players hand is always players.length * 2. So deck is 15 - (players.length * 2).
  // If Jester is drawing: they draw 2 cards.
  const cardsInPlay = state.players.reduce((acc, p) => acc + p.cards.length, 0);
  deckCountDisplay.innerText = 15 - cardsInPlay;

  // Logs Terminal
  terminalLogs.innerHTML = '';
  state.actionLog.forEach(log => {
    const line = document.createElement('div');
    line.className = 'terminal-line';
    line.innerText = log;
    
    // Highlight colors
    if (log.includes('CHALLENGE')) line.style.color = 'var(--danger-red)';
    else if (log.includes('blocked')) line.style.color = 'var(--jester-magenta)';
    else if (log.includes('Income') || log.includes('Foreign Aid') || log.includes('Tax')) line.style.color = 'var(--success-green)';
    else if (log.includes('Coup') || log.includes('ASSASSINATION')) line.style.color = 'var(--gold-coin)';
    
    terminalLogs.appendChild(line);
  });
  terminalLogs.scrollTop = terminalLogs.scrollHeight;

  // Render My Hand Cards
  const myPlayer = state.players.find(p => p.name === localState.playerName);
  myCardsContainer.innerHTML = '';
  
  if (myPlayer) {
    const myCardsHeader = document.getElementById('my-cards-header');
    if (myCardsHeader) {
      myCardsHeader.innerText = `YOUR CARDS (COINS: 💰 ${myPlayer.coins}):`;
    }
    myPlayer.cards.forEach((card, index) => {
      const cardItem = document.createElement('div');
      cardItem.className = `card-item ${card.isDead ? 'is-dead' : ''}`;
      
      const cardInner = document.createElement('div');
      cardInner.className = 'card-inner';
      
      // Front Face
      const cardFront = document.createElement('div');
      cardFront.className = `card-front ${card.character.toLowerCase()}`;
      cardFront.innerHTML = `
        <div class="card-character-name">${card.character.toUpperCase()}</div>
        <div class="card-artwork">${getCardSvg(card.character)}</div>
      `;
      
      // Back Face (Dead Card Overlay)
      const cardBack = document.createElement('div');
      cardBack.className = 'card-back';
      cardBack.innerHTML = `
        <div class="dead-card-overlay">
          <span>ELIMINATED</span>
          <div>${card.character.toUpperCase()}</div>
        </div>
      `;
      
      cardInner.appendChild(cardFront);
      cardInner.appendChild(cardBack);
      cardItem.appendChild(cardInner);
      
      // Add manual interactions if in Influence loss or Challenge reveal
      cardItem.addEventListener('click', () => {
        if (card.isDead) return;
        
        if (state.state === 'INFLUENCE_LOSS' && state.influenceLoss.playerName === localState.playerName) {
          playSound('click');
          socket.emit('eliminate_card', { cardIndex: index });
        } else if (state.state === 'CHALLENGE_REVEAL' && state.challenge.challengedName === localState.playerName) {
          playSound('click');
          socket.emit('reveal_card', { cardIndex: index });
        }
      });
      
      myCardsContainer.appendChild(cardItem);
    });
  }

  // Render Opponents in Circle
  const otherPlayers = state.players.filter(p => p.name !== localState.playerName);
  const totalOpponents = otherPlayers.length;
  opponentsContainer.innerHTML = '';
  
  otherPlayers.forEach((player, i) => {
    // Arrange in an arc across the top and sides of the table (leaving bottom open)
    let angle;
    if (totalOpponents === 1) {
      angle = 270; // Straight up (top center)
    } else {
      const startAngle = 200; // Left-top side
      const endAngle = 340;   // Right-top side
      angle = startAngle + i * ((endAngle - startAngle) / (totalOpponents - 1));
    }
    
    // Positioning offsets using ellipse dimensions
    const radiusX = 42; 
    const radiusY = 32;
    const x = 50 + radiusX * Math.cos(angle * Math.PI / 180);
    const y = 50 + radiusY * Math.sin(angle * Math.PI / 180);
    
    const opponentCard = document.createElement('div');
    opponentCard.className = `opponent-card card-panel ${player.cards.every(c => c.isDead) ? 'is-dead' : ''}`;
    
    // Set absolute positions
    opponentCard.style.left = `${x}%`;
    opponentCard.style.top = `${y}%`;
    
    // Highlight if active turn
    if (state.turnIndex === state.players.findIndex(p => p.id === player.id)) {
      opponentCard.classList.add('is-active-turn');
    }
    
    // Build card backs represent alive cards
    let cardBacks = '';
    let deadCards = '';
    
    player.cards.forEach(c => {
      if (c.isDead) {
        deadCards += `<span class="dead-card-tag">${c.character.substring(0, 4)}</span>`;
      } else {
        cardBacks += `<span class="card-back-dot"></span>`;
      }
    });

    opponentCard.innerHTML = `
      <div class="opponent-name">${player.name} ${player.isBot ? '🤖' : ''}</div>
      <div class="opponent-info-row">
        <div class="opponent-coins">💰 ${player.coins}</div>
        <div class="opponent-cards-count">${cardBacks}</div>
      </div>
      <div class="opponent-dead-cards">${deadCards}</div>
    `;
    
    // Target click handler
    opponentCard.addEventListener('click', () => {
      if (localState.targetSelectionMode) {
        handleOpponentClick(player.id);
      }
    });
    
    opponentsContainer.appendChild(opponentCard);
  });

  // Target selection highlight reset if turn ends
  if (!amActive || state.state !== 'PLAYING') {
    cancelTargetSelection();
  }

  // 4. Overlays Manager
  renderDecisionOverlay(state);
  renderExchangeOverlay(state);
}

// ==========================================
// SOCKET EVENT ROUTERS
// ==========================================
socket.on('connect', () => {
  console.log('Connected to socket server');
  // Auto-rejoin room if we disconnected while playing/waiting
  if (localState.roomCode && localState.playerName) {
    socket.emit('join_room', { roomCode: localState.roomCode, playerName: localState.playerName });
  }
});

socket.on('error_msg', (msg) => {
  showToast(msg, 'danger');
  // If the room was wiped or closed, throw us back to the home screen
  if (msg === 'Room not found.' || msg === 'Game is already in progress.') {
    localState.roomCode = null;
    showScreen('lobby-screen');
  }
});

socket.on('game_state', (state) => {
  console.log('Received State:', state);
  
  // Play sound indicator if coin total or state updates
  if (localState.gameState !== state.state) {
    if (state.state === 'CHALLENGE_REVEAL') playSound('challenge');
    else if (state.state === 'INFLUENCE_LOSS') playSound('elimination');
    else if (state.state === 'PLAYING') playSound('click');
  }
  
  renderGameState(state);
});
