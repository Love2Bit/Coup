import { selectBotAction, selectBotResponse, selectBotCardToLose, selectBotExchangeCards } from './bot.js';

export const CARD_TYPES = {
  DUKE: 'Duke',
  ASSASSIN: 'Assassin',
  CAPTAIN: 'Captain',
  JESTER: 'Jester',
  CONTESSA: 'Contessa'
};

const DECK_COMPOSITION = [
  CARD_TYPES.DUKE, CARD_TYPES.DUKE, CARD_TYPES.DUKE,
  CARD_TYPES.ASSASSIN, CARD_TYPES.ASSASSIN, CARD_TYPES.ASSASSIN,
  CARD_TYPES.CAPTAIN, CARD_TYPES.CAPTAIN, CARD_TYPES.CAPTAIN,
  CARD_TYPES.JESTER, CARD_TYPES.JESTER, CARD_TYPES.JESTER,
  CARD_TYPES.CONTESSA, CARD_TYPES.CONTESSA, CARD_TYPES.CONTESSA
];

function shuffle(array) {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
}

export class CoupGame {
  constructor(roomCode, broadcastState) {
    this.roomCode = roomCode;
    this.broadcastState = broadcastState; // callback to emit updates to all players in the room
    this.players = [];
    this.deck = [];
    this.treasury = 0;
    this.turnIndex = 0;
    this.state = 'LOBBY'; // LOBBY, ACTION_DECLARED, COUNTERACTION_DECLARED, CHALLENGE_REVEAL, INFLUENCE_LOSS, EXCHANGE_CHOICE, GAME_OVER
    this.actionLog = [];
    this.botTimeouts = [];
    
    // turn state containers
    this.pendingAction = null;
    this.pendingCounteraction = null;
    this.challenge = null;
    this.influenceLoss = null; // { playerId, reason, afterInfluenceLoss }
    this.exchangeChoice = null; // { playerId, cards: [] }

    // Timers
    this.timer = null;
    this.timerDuration = 15; // seconds
    this.timerRemaining = 0;
    this.timerInterval = null;

    // Bot automation speed
    this.botDelay = 1000;
    this.settings = {
      thinkTime: 15,
      startingCoins: 2,
      botBluffRate: 0.4
    };
  }

  addLog(msg) {
    this.actionLog.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
    if (this.actionLog.length > 50) {
      this.actionLog.shift();
    }
  }

  addPlayer(id, name, isBot = false) {
    if (this.state !== 'LOBBY') return false;
    if (this.players.length >= 6) return false;

    // Check if player name already exists
    let nameToUse = name;
    let counter = 1;
    while (this.players.some(p => p.name === nameToUse)) {
      nameToUse = `${name} (${counter++})`;
    }

    this.players.push({
      id,
      name: nameToUse,
      coins: 2,
      cards: [], // { character, isDead }
      isBot,
      isConnected: true,
      responses: {} // Used during voting/action-response windows
    });

    this.addLog(`${nameToUse} joined the room.`);
    this.update();
    return true;
  }

  removePlayer(id) {
    const playerIndex = this.players.findIndex(p => p.id === id);
    if (playerIndex === -1) return;
    const player = this.players[playerIndex];

    if (this.state === 'LOBBY') {
      this.players.splice(playerIndex, 1);
      this.addLog(`${player.name} left the room.`);
    } else {
      player.isConnected = false;
      this.addLog(`${player.name} disconnected.`);
      // If it's this player's turn to act or make a decision, we should automate it or handle it.
      this.handlePlayerDisconnection(player.id);
    }
    this.update();
  }

  handlePlayerDisconnection(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player) return;

    // Kill player influence cards immediately so they are out of the game
    player.cards.forEach(c => { c.isDead = true; });
    this.addLog(`${player.name}'s influence was eliminated due to disconnection.`);
    
    // Check if game is over
    if (this.checkWinner()) return;

    // If it was their turn, or they had a pending action/decision, resolve it
    if (this.state === 'INFLUENCE_LOSS' && this.influenceLoss?.playerId === playerId) {
      this.resolveInfluenceLossAuto(playerId);
    } else if (this.state === 'EXCHANGE_CHOICE' && this.exchangeChoice?.playerId === playerId) {
      this.resolveExchangeAuto(playerId);
    } else if (this.state === 'CHALLENGE_REVEAL' && this.challenge?.challengedId === playerId) {
      this.resolveChallengeRevealAuto(playerId);
    } else {
      // If we were waiting for their response to an action, mark them as 'pass'
      this.registerResponse(playerId, 'pass');
    }
  }

  start(settings = {}) {
    if (this.players.length < 2) {
      this.addLog('Cannot start game with less than 2 players.');
      this.update();
      return false;
    }

    // Configure settings
    this.settings = {
      thinkTime: 15,
      startingCoins: 2,
      botBluffRate: 0.4,
      ...settings
    };
    this.timerDuration = this.settings.thinkTime;

    this.state = 'PLAYING';
    this.deck = shuffle(DECK_COMPOSITION);
    this.treasury = 50; // Arbitrary treasury pool

    // Deal 2 cards to each player
    this.players.forEach(p => {
      p.coins = this.settings.startingCoins;
      p.cards = [
        { character: this.deck.pop(), isDead: false },
        { character: this.deck.pop(), isDead: false }
      ];
      p.isConnected = true;
    });

    this.turnIndex = Math.floor(Math.random() * this.players.length);
    this.addLog(`Game started! It is ${this.getCurrentPlayer().name}'s turn.`);
    this.startTurn();
    return true;
  }

  getCurrentPlayer() {
    return this.players[this.turnIndex];
  }

  getAlivePlayers() {
    return this.players.filter(p => p.cards.some(c => !c.isDead));
  }

  nextTurn() {
    this.clearTimer();
    if (this.checkWinner()) return;

    let attempts = 0;
    do {
      this.turnIndex = (this.turnIndex + 1) % this.players.length;
      attempts++;
    } while (this.getCurrentPlayer().cards.every(c => c.isDead) && attempts < this.players.length);

    this.startTurn();
  }

  startTurn() {
    this.state = 'PLAYING';
    this.pendingAction = null;
    this.pendingCounteraction = null;
    this.challenge = null;
    this.influenceLoss = null;
    this.exchangeChoice = null;
    
    const activePlayer = this.getCurrentPlayer();
    this.addLog(`It is now ${activePlayer.name}'s turn.`);

    // Enforce Coup rule if coins >= 10
    if (activePlayer.coins >= 10) {
      this.addLog(`${activePlayer.name} has 10 or more coins and is forced to Coup.`);
    }

    this.update();

    // Trigger Bot action if the current player is a bot
    if (activePlayer.isBot) {
      setTimeout(() => {
        const botAction = selectBotAction(activePlayer, this.players, this.deck.length, this.settings);
        this.declareAction(activePlayer.id, botAction.actionName, botAction.targetId);
      }, this.botDelay);
    }
  }

  // Declares an action on a player's turn
  declareAction(playerId, actionName, targetId = null) {
    const player = this.players.find(p => p.id === playerId);
    if (!player || player !== this.getCurrentPlayer() || this.state !== 'PLAYING') return;

    // Validate force coup rule
    if (player.coins >= 10 && actionName !== 'coup') {
      return;
    }

    // Validate coins
    if (actionName === 'coup' && player.coins < 7) return;
    if (actionName === 'assassinate' && player.coins < 3) return;

    // Deduct coins for assassination or coup immediately
    if (actionName === 'coup') player.coins -= 7;
    if (actionName === 'assassinate') player.coins -= 3;

    const target = targetId ? this.players.find(p => p.id === targetId) : null;
    const targetName = target ? target.name : '';

    this.pendingAction = {
      source: playerId,
      name: actionName,
      target: targetId,
      claimedCharacter: this.getClaimedCharacter(actionName),
      resolved: false
    };

    // Log the action
    let logMsg = `${player.name} declared ${actionName.toUpperCase()}`;
    if (target) logMsg += ` targeting ${targetName}`;
    if (this.pendingAction.claimedCharacter) logMsg += ` claiming to have a ${this.pendingAction.claimedCharacter}`;
    this.addLog(logMsg);

    // Income and Coup cannot be challenged or blocked
    if (actionName === 'income') {
      player.coins += 1;
      this.nextTurn();
    } else if (actionName === 'coup') {
      this.transitionToInfluenceLoss(targetId, `${player.name}'s Coup`, () => this.nextTurn());
    } else {
      // Transition to action declared state to wait for challenges or blocks
      this.state = 'ACTION_DECLARED';
      this.resetResponses();
      this.startResponseTimer(() => this.resolvePendingAction());
    }
  }

  getClaimedCharacter(actionName) {
    switch (actionName) {
      case 'tax': return CARD_TYPES.DUKE;
      case 'assassinate': return CARD_TYPES.ASSASSIN;
      case 'steal': return CARD_TYPES.CAPTAIN;
      case 'exchange': return CARD_TYPES.JESTER;
      default: return null;
    }
  }

  getNextInTurnPlayer(sourceId) {
    const idx = this.players.findIndex(p => p.id === sourceId);
    if (idx === -1) return null;
    let nextIdx = idx;
    do {
      nextIdx = (nextIdx + 1) % this.players.length;
    } while (nextIdx !== idx && this.players[nextIdx].cards.every(c => c.isDead));
    return this.players[nextIdx];
  }

  isAllowedResponder(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player || player.cards.every(c => c.isDead)) return false;

    if (this.state === 'ACTION_DECLARED') {
      const act = this.pendingAction;
      if (!act) return false;
      
      // Foreign aid can be blocked by anyone claiming Duke
      if (act.name === 'foreign_aid') {
        return playerId !== act.source;
      }
      
      // If targeted, only the targeted player is allowed to challenge/respond
      if (act.target) {
        return act.target === playerId;
      }
      
      // Otherwise (self actions), only the next in turn is allowed to challenge
      const nextPlayer = this.getNextInTurnPlayer(act.source);
      return nextPlayer && nextPlayer.id === playerId;
    }
    
    if (this.state === 'COUNTERACTION_DECLARED') {
      const block = this.pendingCounteraction;
      if (!block) return false;
      
      // Only the player whose action was blocked is allowed to challenge the blocker
      return block.action && block.action.source === playerId;
    }
    
    return false;
  }

  clearBotTimeouts() {
    if (this.botTimeouts) {
      this.botTimeouts.forEach(t => clearTimeout(t));
      this.botTimeouts = [];
    }
  }

  resetResponses() {
    this.clearBotTimeouts();
    this.players.forEach(p => {
      p.responses = {};
      const isAlive = p.cards.some(c => !c.isDead);
      if (!isAlive || !this.isAllowedResponder(p.id)) {
        p.responses[p.id] = 'pass';
      }
    });
    
    // Auto-pass the initiator of the current phase
    if (this.state === 'ACTION_DECLARED') {
      const activePlayer = this.getCurrentPlayer();
      activePlayer.responses[activePlayer.id] = 'pass';
    } else if (this.state === 'COUNTERACTION_DECLARED' && this.pendingCounteraction) {
      const blockerId = this.pendingCounteraction.source;
      const blocker = this.players.find(p => p.id === blockerId);
      if (blocker) {
        blocker.responses[blocker.id] = 'pass';
      }
    }
  }

  startResponseTimer(onTimeout) {
    this.clearTimer();
    
    // Bots respond instantly
    this.triggerBotResponses();

    if (this.timerDuration === 0) {
      // Unlimited think time - do not set up interval ticks
      this.timerRemaining = 0;
      this.update();
      return;
    }

    this.timerRemaining = this.timerDuration;
    this.timerInterval = setInterval(() => {
      this.timerRemaining--;
      if (this.timerRemaining <= 0) {
        this.clearTimer();
        onTimeout();
      } else {
        this.broadcastState(this.roomCode);
      }
    }, 1000);
  }

  clearTimer() {
    this.clearBotTimeouts();
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.timerRemaining = 0;
  }

  triggerBotResponses() {
    const alivePlayers = this.getAlivePlayers();
    alivePlayers.forEach(p => {
      if (p.isBot) {
        // Skip if they already responded (like auto-passed)
        if (p.responses[p.id]) return;
        
        if (this.state === 'COUNTERACTION_DECLARED') {
          const response = selectBotResponse(p, this.pendingCounteraction, this.players, this.deck.length, this.settings);
          // Bot either challenges the block or passes
          const timeoutHandle = setTimeout(() => {
            this.botTimeouts = this.botTimeouts.filter(t => t !== timeoutHandle);
            this.registerResponse(p.id, response);
          }, this.botDelay / 2);
          this.botTimeouts.push(timeoutHandle);
        } else if (this.state === 'ACTION_DECLARED') {
          // The active player (actor) does not respond to their own action
          if (p.id === this.getCurrentPlayer().id) return;
          
          const response = selectBotResponse(p, this.pendingAction, this.players, this.deck.length, this.settings);
          const timeoutHandle = setTimeout(() => {
            this.botTimeouts = this.botTimeouts.filter(t => t !== timeoutHandle);
            this.registerResponse(p.id, response);
          }, this.botDelay / 2);
          this.botTimeouts.push(timeoutHandle);
        }
      }
    });
  }

  registerResponse(playerId, responseType) {
    if (this.state !== 'ACTION_DECLARED' && this.state !== 'COUNTERACTION_DECLARED') {
      return;
    }

    const player = this.players.find(p => p.id === playerId);
    if (!player || player.cards.every(c => c.isDead)) return;

    // Validate response based on state
    if (this.state === 'ACTION_DECLARED') {
      // responseType: 'pass', 'challenge', 'block_duke', 'block_captain', 'block_jester', 'block_contessa'
      if (responseType === 'challenge') {
        this.clearTimer();
        this.handleChallenge(playerId, this.pendingAction);
        return;
      } else if (responseType.startsWith('block_')) {
        this.clearTimer();
        const character = responseType.split('_')[1];
        const formattedCharacter = character.charAt(0).toUpperCase() + character.slice(1);
        this.handleCounteraction(playerId, formattedCharacter);
        return;
      } else {
        player.responses[playerId] = 'pass';
      }
    } else if (this.state === 'COUNTERACTION_DECLARED') {
      // responseType: 'pass', 'challenge'
      if (responseType === 'challenge') {
        this.clearTimer();
        this.handleChallenge(playerId, this.pendingCounteraction);
        return;
      } else {
        player.responses[playerId] = 'pass';
      }
    }

    // Check if all alive players have responded
    const alivePlayers = this.getAlivePlayers();
    const activePlayer = this.getCurrentPlayer();
    
    const allResponded = alivePlayers.every(p => {
      if (this.state === 'ACTION_DECLARED' && p.id === activePlayer.id) return true;
      if (this.state === 'COUNTERACTION_DECLARED' && p.id === this.pendingCounteraction.source) return true;
      return p.responses[p.id] === 'pass';
    });

    if (allResponded) {
      this.clearTimer();
      if (this.state === 'ACTION_DECLARED') {
        this.resolvePendingAction();
      } else if (this.state === 'COUNTERACTION_DECLARED') {
        this.resolvePendingCounteraction();
      }
    } else {
      this.update();
    }
  }

  handleChallenge(challengerId, challengedObj) {
    const challenger = this.players.find(p => p.id === challengerId);
    const challenged = this.players.find(p => p.id === challengedObj.source);
    
    this.challenge = {
      challengerId,
      challengedId: challenged.id,
      targetCharacter: challengedObj.claimedCharacter,
      action: challengedObj
    };

    this.addLog(`${challenger.name} CHALLENGED ${challenged.name}'s claim to have a ${challengedObj.claimedCharacter}!`);
    this.state = 'CHALLENGE_REVEAL';
    this.update();

    // If bot is challenged, automate its card reveal
    if (challenged.isBot) {
      const timeoutHandle = setTimeout(() => {
        this.botTimeouts = this.botTimeouts.filter(t => t !== timeoutHandle);
        // Find if bot has the claimed card in hand (active)
        const matchingCardIndex = challenged.cards.findIndex(c => !c.isDead && c.character === challengedObj.claimedCharacter);
        if (matchingCardIndex !== -1) {
          this.revealCard(challenged.id, matchingCardIndex);
        } else {
          // Bot was bluffing, must choose a card to lose
          const cardToLoseIndex = selectBotCardToLose(challenged);
          this.revealCard(challenged.id, cardToLoseIndex);
        }
      }, this.botDelay);
      this.botTimeouts.push(timeoutHandle);
    }
  }

  revealCard(playerId, cardIndex) {
    if (this.state !== 'CHALLENGE_REVEAL' || !this.challenge) return;
    if (this.challenge.challengedId !== playerId) return;

    const player = this.players.find(p => p.id === playerId);
    if (!player || cardIndex < 0 || cardIndex >= player.cards.length) return;
    
    const card = player.cards[cardIndex];
    if (card.isDead) return;

    const targetCharacter = this.challenge.targetCharacter;
    const challenger = this.players.find(p => p.id === this.challenge.challengerId);

    if (card.character === targetCharacter) {
      // Truth! Challenged player proved it
      this.addLog(`${player.name} proved they were telling the truth by showing the ${card.character}!`);
      
      // Shuffle the proven card back into the deck and draw a new one
      player.cards[cardIndex] = { character: this.exchangeCardInDeck(card.character), isDead: false };

      // Challenger loses influence
      this.addLog(`${challenger.name} lost influence for the incorrect challenge.`);
      
      this.transitionToInfluenceLoss(challenger.id, 'Incorrect Challenge', () => {
        // Resume action execution after the challenger chooses their card to lose
        if (this.challenge.action === this.pendingAction) {
          // If the original action is assassinate, it goes through unless blocked.
          // Wait! If the original action is assassinate and target challenged it and lost, the target now loses their second influence!
          if (this.pendingAction.name === 'assassinate') {
            const target = this.players.find(p => p.id === this.pendingAction.target);
            if (target.cards.every(c => c.isDead)) {
              // Target is already dead from challenge loss, so turn ends
              this.nextTurn();
            } else {
              // Target is still alive, so assassination takes effect
              this.addLog(`${player.name}'s ASSASSINATION resolves targeting ${target.name}.`);
              this.transitionToInfluenceLoss(target.id, 'Assassination', () => this.nextTurn());
            }
          } else {
            // For other actions, resolve immediately
            this.resolvePendingActionSuccess();
          }
        } else {
          // The challenged object was a block counteraction
          // Block was successful, so the action is stopped.
          this.addLog(`Action blocked successfully by ${player.name}.`);
          this.nextTurn();
        }
      });

    } else {
      // Lie! Challenged player fails the challenge, loses the card they revealed
      this.addLog(`${player.name} was lying! The revealed ${card.character} is now dead.`);
      card.isDead = true;

      // Check if game is over
      if (this.checkWinner()) return;

      // If it was the active player lying about an action:
      if (this.challenge.action === this.pendingAction) {
        this.nextTurn();
      } else {
        // If it was the blocker lying about a block counteraction:
        // The block fails! The original action succeeds.
        this.addLog(`${player.name}'s block failed. The original action resolves.`);
        if (this.pendingAction.name === 'assassinate') {
          const target = this.players.find(p => p.id === this.pendingAction.target);
          if (target.cards.every(c => c.isDead)) {
            this.nextTurn();
          } else {
            this.transitionToInfluenceLoss(target.id, 'Assassination', () => this.nextTurn());
          }
        } else if (this.pendingAction.name === 'steal') {
          const active = this.getCurrentPlayer();
          const target = this.players.find(p => p.id === this.pendingAction.target);
          const stealAmount = Math.min(target.coins, 2);
          target.coins -= stealAmount;
          active.coins += stealAmount;
          this.addLog(`${active.name} stole ${stealAmount} coins from ${target.name}.`);
          this.nextTurn();
        }
      }
    }
  }

  resolveChallengeRevealAuto(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player) return;
    const activeCardIdx = player.cards.findIndex(c => !c.isDead);
    if (activeCardIdx !== -1) {
      this.revealCard(playerId, activeCardIdx);
    }
  }

  exchangeCardInDeck(character) {
    this.deck.push(character);
    this.deck = shuffle(this.deck);
    return this.deck.pop();
  }

  handleCounteraction(playerId, character) {
    const player = this.players.find(p => p.id === playerId);
    this.pendingCounteraction = {
      source: playerId,
      claimedCharacter: character,
      action: this.pendingAction
    };

    this.addLog(`${player.name} claimed ${character} to block ${this.getCurrentPlayer().name}'s ${this.pendingAction.name.toUpperCase()}!`);
    this.state = 'COUNTERACTION_DECLARED';
    this.resetResponses();
    this.startResponseTimer(() => this.resolvePendingCounteraction());
  }

  resolvePendingAction() {
    const action = this.pendingAction;
    if (!action) return;

    this.addLog(`${this.getCurrentPlayer().name}'s ${action.name.toUpperCase()} resolves.`);
    this.resolvePendingActionSuccess();
  }

  resolvePendingActionSuccess() {
    const activePlayer = this.getCurrentPlayer();
    const actionName = this.pendingAction.name;
    const target = this.pendingAction.target ? this.players.find(p => p.id === this.pendingAction.target) : null;

    if (actionName === 'foreign_aid') {
      activePlayer.coins += 2;
      this.nextTurn();
    } else if (actionName === 'tax') {
      activePlayer.coins += 3;
      this.nextTurn();
    } else if (actionName === 'steal') {
      const stealAmount = Math.min(target.coins, 2);
      target.coins -= stealAmount;
      activePlayer.coins += stealAmount;
      this.addLog(`${activePlayer.name} stole ${stealAmount} coins from ${target.name}.`);
      this.nextTurn();
    } else if (actionName === 'assassinate') {
      this.transitionToInfluenceLoss(target.id, 'Assassination', () => this.nextTurn());
    } else if (actionName === 'exchange') {
      this.transitionToExchange(activePlayer.id);
    }
  }

  resolvePendingCounteraction() {
    // Block goes unchallenged and succeeds. Action is stopped.
    this.addLog(`Action blocked successfully by ${this.players.find(p => p.id === this.pendingCounteraction.source).name}.`);
    this.nextTurn();
  }

  transitionToInfluenceLoss(playerId, reason, afterInfluenceLoss) {
    const player = this.players.find(p => p.id === playerId);
    this.state = 'INFLUENCE_LOSS';
    this.influenceLoss = {
      playerId,
      reason,
      afterInfluenceLoss
    };
    this.update();

    if (player.isBot) {
      const timeoutHandle = setTimeout(() => {
        this.botTimeouts = this.botTimeouts.filter(t => t !== timeoutHandle);
        const cardIndex = selectBotCardToLose(player);
        this.eliminateCard(playerId, cardIndex);
      }, this.botDelay);
      this.botTimeouts.push(timeoutHandle);
    }
  }

  eliminateCard(playerId, cardIndex) {
    if (this.state !== 'INFLUENCE_LOSS' || !this.influenceLoss) return;
    if (this.influenceLoss.playerId !== playerId) return;

    const player = this.players.find(p => p.id === playerId);
    if (!player || cardIndex < 0 || cardIndex >= player.cards.length) return;

    const card = player.cards[cardIndex];
    if (card.isDead) return;

    card.isDead = true;
    this.addLog(`${player.name} revealed dead card: ${card.character} due to ${this.influenceLoss.reason}.`);

    const callback = this.influenceLoss.afterInfluenceLoss;
    this.influenceLoss = null;

    if (this.checkWinner()) return;

    callback();
  }

  resolveInfluenceLossAuto(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player) return;
    const cardIdx = player.cards.findIndex(c => !c.isDead);
    if (cardIdx !== -1) {
      this.eliminateCard(playerId, cardIdx);
    }
  }

  transitionToExchange(playerId) {
    const player = this.players.find(p => p.id === playerId);
    this.state = 'EXCHANGE_CHOICE';

    // Draw 2 cards from deck
    const drawn = [this.deck.pop(), this.deck.pop()];
    
    this.exchangeChoice = {
      playerId,
      cards: [...player.cards.filter(c => !c.isDead).map(c => c.character), ...drawn]
    };
    
    this.update();

    if (player.isBot) {
      setTimeout(() => {
        // Bot has N alive cards, drawn 2. Needs to select 2 to keep.
        const numKeep = player.cards.filter(c => !c.isDead).length;
        const keptCards = selectBotExchangeCards(this.exchangeChoice.cards, numKeep);
        this.exchangeCards(playerId, keptCards);
      }, this.botDelay);
    }
  }

  exchangeCards(playerId, keptCards) {
    if (this.state !== 'EXCHANGE_CHOICE' || !this.exchangeChoice) return;
    if (this.exchangeChoice.playerId !== playerId) return;

    const player = this.players.find(p => p.id === playerId);
    if (!player) return;

    const aliveCount = player.cards.filter(c => !c.isDead).length;
    if (keptCards.length !== aliveCount) return;

    // Put everything back in the deck, then construct player's hand with kept cards, and re-draw the rest
    const allAvailable = [...this.exchangeChoice.cards];
    
    // Remove kept cards from allAvailable to see what is returned
    keptCards.forEach(c => {
      const idx = allAvailable.indexOf(c);
      if (idx !== -1) allAvailable.splice(idx, 1);
    });

    // Put returned cards back in deck
    allAvailable.forEach(c => this.deck.push(c));
    this.deck = shuffle(this.deck);

    // Update player cards: replace the active ones with kept ones
    let keptIdx = 0;
    player.cards = player.cards.map(c => {
      if (c.isDead) return c;
      return { character: keptCards[keptIdx++], isDead: false };
    });

    this.addLog(`${player.name} completed the Jester Exchange.`);
    this.exchangeChoice = null;
    this.nextTurn();
  }

  resolveExchangeAuto(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player || !this.exchangeChoice) return;
    
    const aliveCount = player.cards.filter(c => !c.isDead).length;
    // Just keep the first N cards of exchange choices
    const kept = this.exchangeChoice.cards.slice(0, aliveCount);
    this.exchangeCards(playerId, kept);
  }

  checkWinner() {
    const alive = this.getAlivePlayers();
    if (alive.length === 1 && this.state !== 'LOBBY') {
      this.state = 'GAME_OVER';
      this.clearTimer();
      this.addLog(`GAME OVER! ${alive[0].name} is the winner!`);
      this.update();
      return true;
    }
    return false;
  }

  resetToLobby() {
    this.state = 'LOBBY';
    this.deck = [];
    this.actionLog = [];
    this.turnIndex = 0;
    this.challenge = null;
    this.counteraction = null;
    this.exchangeChoice = null;
    this.activeAction = null;
    this.pendingAction = null;
    this.pendingCounteraction = null;
    this.influenceLoss = null;
    this.clearTimer();
    
    // Reset player states
    this.players.forEach(p => {
      p.coins = this.settings.startingCoins;
      p.cards = [];
      p.isDead = false;
      p.responses = {};
    });
    
    this.addLog(`Room reset back to lobby.`);
    this.update();
  }

  // Sanitizes game state to be sent to clients. Hides card secrets!
  getSanitizedState(clientId) {
    return {
      roomCode: this.roomCode,
      state: this.state,
      turnIndex: this.turnIndex,
      actionLog: this.actionLog,
      timerRemaining: this.timerRemaining,
      settings: this.settings,
      players: this.players.map(p => {
        const isSelf = p.id === clientId;
        return {
          id: p.id,
          name: p.name,
          coins: p.coins,
          isBot: p.isBot,
          isConnected: p.isConnected,
          hasResponded: p.responses[p.id] === 'pass',
          // Hide card character values if they are face-down and NOT owned by this client
          cards: p.cards.map(c => ({
            character: (isSelf || c.isDead) ? c.character : 'Hidden',
            isDead: c.isDead
          }))
        };
      }),
      pendingAction: this.pendingAction ? {
        sourceName: this.players.find(p => p.id === this.pendingAction.source)?.name,
        name: this.pendingAction.name,
        targetName: this.players.find(p => p.id === this.pendingAction.target)?.name,
        claimedCharacter: this.pendingAction.claimedCharacter
      } : null,
      pendingCounteraction: this.pendingCounteraction ? {
        sourceName: this.players.find(p => p.id === this.pendingCounteraction.source)?.name,
        claimedCharacter: this.pendingCounteraction.claimedCharacter
      } : null,
      challenge: this.challenge ? {
        challengerName: this.players.find(p => p.id === this.challenge.challengerId)?.name,
        challengedName: this.players.find(p => p.id === this.challenge.challengedId)?.name,
        targetCharacter: this.challenge.targetCharacter
      } : null,
      influenceLoss: this.influenceLoss ? {
        playerId: this.influenceLoss.playerId,
        playerName: this.players.find(p => p.id === this.influenceLoss.playerId)?.name,
        reason: this.influenceLoss.reason
      } : null,
      exchangeChoice: (this.exchangeChoice && this.exchangeChoice.playerId === clientId) ? {
        playerId: this.exchangeChoice.playerId,
        cards: this.exchangeChoice.cards
      } : null
    };
  }

  update() {
    this.broadcastState(this.roomCode);
  }
}
