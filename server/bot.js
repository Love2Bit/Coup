const CARD_TYPES = {
  DUKE: 'Duke',
  ASSASSIN: 'Assassin',
  CAPTAIN: 'Captain',
  JESTER: 'Jester',
  CONTESSA: 'Contessa'
};

// Strength ranking of cards for the bot (higher is better to keep)
const CARD_PRIORITY = {
  [CARD_TYPES.CONTESSA]: 5, // Vital for survival
  [CARD_TYPES.ASSASSIN]: 4, // High threat
  [CARD_TYPES.CAPTAIN]: 3,  // Income source & block stealing
  [CARD_TYPES.DUKE]: 2,     // Great income
  [CARD_TYPES.JESTER]: 1    // Card swapping & block stealing
};

// Select action for bot turn
export function selectBotAction(botPlayer, allPlayers, deckCount, settings) {
  const aliveOpponents = allPlayers.filter(p => p.id !== botPlayer.id && p.cards.some(c => !c.isDead));
  const bluffRate = settings?.botBluffRate ?? 0.4;
  
  // Mandatory Coup
  if (botPlayer.coins >= 10) {
    return { actionName: 'coup', targetId: selectOpponentTarget(aliveOpponents) };
  }

  // Choose a random opponent target in case we do assassinate or steal
  const targetId = selectOpponentTarget(aliveOpponents);
  const botHand = botPlayer.cards.filter(c => !c.isDead).map(c => c.character);

  // If we can assassinate, check if we should
  if (botPlayer.coins >= 3 && targetId) {
    const hasAssassin = botHand.includes(CARD_TYPES.ASSASSIN);
    const triggerChance = hasAssassin ? 0.85 : (bluffRate * 0.5); // Scale bluffing on assassin
    if (Math.random() < triggerChance) {
      return { actionName: 'assassinate', targetId };
    }
  }

  // Determine other actions based on hand and random chance
  const hasDuke = botHand.includes(CARD_TYPES.DUKE);
  const hasCaptain = botHand.includes(CARD_TYPES.CAPTAIN);
  const hasJester = botHand.includes(CARD_TYPES.JESTER);

  const roll = Math.random();

  // 1. Tax (Duke)
  if (hasDuke && roll < 0.7) return { actionName: 'tax', targetId: null };
  if (!hasDuke && roll < (bluffRate * 0.5)) return { actionName: 'tax', targetId: null }; // Bluff Duke

  // 2. Steal (Captain)
  if (targetId) {
    const targetPlayer = allPlayers.find(p => p.id === targetId);
    if (targetPlayer && targetPlayer.coins > 0) {
      if (hasCaptain && roll < 0.7) return { actionName: 'steal', targetId };
      if (!hasCaptain && roll < (bluffRate * 0.5)) return { actionName: 'steal', targetId }; // Bluff Captain
    }
  }

  // 3. Jester Exchange
  if (hasJester && roll < 0.6) return { actionName: 'exchange', targetId: null };
  if (!hasJester && roll < (bluffRate * 0.25)) return { actionName: 'exchange', targetId: null }; // Bluff Jester

  // 4. Foreign Aid
  if (roll < 0.5) return { actionName: 'foreign_aid', targetId: null };

  // 5. Default to Income
  return { actionName: 'income', targetId: null };
}

// Select an opponent target (prefer players with more coins or fewer influence cards)
function selectOpponentTarget(opponents) {
  if (opponents.length === 0) return null;
  // Sort by danger level: fewer active cards (closer to elimination) or most coins
  const sorted = [...opponents].sort((a, b) => {
    const aInfluence = a.cards.filter(c => !c.isDead).length;
    const bInfluence = b.cards.filter(c => !c.isDead).length;
    if (aInfluence !== bInfluence) return aInfluence - bInfluence; // Target weak players first
    return b.coins - a.coins; // Otherwise target rich players
  });
  return sorted[0].id;
}

// Counts visible cards of a specific type (in hand + dead on board)
function countVisibleCards(character, botPlayer, allPlayers) {
  let count = 0;
  
  // Count in bot's hand
  botPlayer.cards.forEach(c => {
    if (c.character === character) count++;
  });

  // Count dead cards of everyone
  allPlayers.forEach(p => {
    p.cards.forEach(c => {
      if (c.isDead && c.character === character) {
        count++;
      }
    });
  });

  return count;
}

// Select response (allow, challenge, block)
export function selectBotResponse(botPlayer, pendingActionOrCounteraction, allPlayers, deckCount, settings) {
  const isAction = !pendingActionOrCounteraction.hasOwnProperty('action'); // Counteractions have 'action' property
  const actorId = pendingActionOrCounteraction.source;
  const actor = allPlayers.find(p => p.id === actorId);
  const bluffRate = settings?.botBluffRate ?? 0.4;

  // If the bot is already dead, it can't respond
  if (botPlayer.cards.every(c => c.isDead)) return 'pass';

  // 1. Check for guaranteed lie detection
  const claimedChar = pendingActionOrCounteraction.claimedCharacter;
  if (claimedChar) {
    const visibleCount = countVisibleCards(claimedChar, botPlayer, allPlayers);
    if (visibleCount >= 3) {
      // 100% bluff detected! CHALLENGE!
      return 'challenge';
    }
  }

  const botHand = botPlayer.cards.filter(c => !c.isDead).map(c => c.character);
  const targetId = pendingActionOrCounteraction.target;

  if (isAction) {
    const actionName = pendingActionOrCounteraction.name;

    // 2. Target specific defense (Blocks)
    if (targetId === botPlayer.id) {
      if (actionName === 'assassinate') {
        // Block with Contessa if possible. Bluff Contessa if we don't have it since it's do-or-die.
        return 'block_contessa';
      }
      if (actionName === 'steal') {
        // Block with Captain or Jester.
        if (botHand.includes(CARD_TYPES.CAPTAIN)) return 'block_captain';
        if (botHand.includes(CARD_TYPES.JESTER)) return 'block_jester';
        // Bluff block based on bluff rate (higher bluff = more likely to bluff block)
        if (Math.random() < (0.5 + bluffRate * 0.5)) {
          return Math.random() < 0.5 ? 'block_captain' : 'block_jester';
        }
        return 'pass';
      }
    }

    // 3. Foreign Aid block (any player can block with Duke)
    if (actionName === 'foreign_aid') {
      const hasDuke = botHand.includes(CARD_TYPES.DUKE);
      const blockChance = hasDuke ? 0.4 : (bluffRate * 0.15); // Scale bluff block on Duke
      if (Math.random() < blockChance) {
        return 'block_duke';
      }
    }

    // 4. Random challenges against active player
    // Don't challenge if player has high probability of being honest or if it's early
    let challengeChance = 0.01 + (bluffRate * 0.1); // Higher bluff rates also make bots more aggressive
    if (actor.coins >= 8) challengeChance = 0.1 + (bluffRate * 0.25); // More likely to challenge players close to Coup

    if (Math.random() < challengeChance) {
      return 'challenge';
    }
  } else {
    // We are reacting to a block (Counteraction)
    // If the bot is the one who was blocked, it is more motivated to challenge the block
    const originalActorId = pendingActionOrCounteraction.action.source;
    const isBotOriginalActor = originalActorId === botPlayer.id;

    let challengeChance = 0.05;
    if (isBotOriginalActor) {
      challengeChance = 0.25; // 25% chance to challenge the block if our action was stopped
    }

    if (Math.random() < challengeChance) {
      return 'challenge';
    }
  }

  return 'pass';
}

// Bot selects which card to reveal (lose) when it is forced to do so
export function selectBotCardToLose(botPlayer) {
  const aliveCards = botPlayer.cards
    .map((c, index) => ({ character: c.character, isDead: c.isDead, index }))
    .filter(c => !c.isDead);

  if (aliveCards.length === 1) return aliveCards[0].index;

  // Sort alive cards by priority (lowest first) so we discard the weakest card
  aliveCards.sort((a, b) => {
    return CARD_PRIORITY[a.character] - CARD_PRIORITY[b.character];
  });

  return aliveCards[0].index;
}

// Bot selects which cards to keep during Jester Exchange
export function selectBotExchangeCards(availableCards, numKeep) {
  // Sort all available cards by priority (highest first)
  const sorted = [...availableCards].sort((a, b) => {
    return CARD_PRIORITY[b] - CARD_PRIORITY[a];
  });

  // Keep the top N cards
  return sorted.slice(0, numKeep);
}
