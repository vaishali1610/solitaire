const suits = ['hearts', 'diamonds', 'clubs', 'spades'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

let moveCount = 0;
let moveHistory = [];
let deck = [];
let waste = [];
let stock = [];
let foundations = { hearts: [], diamonds: [], clubs: [], spades: [] };
let tableau = [];
let dragData = null;
let timerInterval = null;
let elapsedSeconds = 0;

function createDeck() {
  const d = [];
  for (let s of suits) {
    for (let r of ranks) {
      d.push({ suit: s, rank: r, faceUp: false });
    }
  }
  return d;
}

const undoBtn = document.getElementById('undo-button');
undoBtn.addEventListener('click', undoMove);

function updateMovesDisplay() {
  const movesDiv = document.getElementById('moves');
  movesDiv.textContent = `Moves: ${moveCount}`;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function updateTimerDisplay() {
  const timerDiv = document.getElementById('timer');
  const minutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const seconds = String(elapsedSeconds % 60).padStart(2, '0');
  timerDiv.textContent = `Time: ${minutes}:${seconds}`;
}

function startTimer() {
  elapsedSeconds = 0;
  updateTimerDisplay();
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    elapsedSeconds++;
    updateTimerDisplay();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function checkStopTimerCondition() {
  if (stock.length === 0 && waste.length === 0) {
    stopTimer();
  }
}

function getRankValue(rank) {
  if (rank === 'A') return 1;
  if (rank === 'J') return 11;
  if (rank === 'Q') return 12;
  if (rank === 'K') return 13;
  return parseInt(rank);
}

function isOppositeColor(s1, s2) {
  const red = ['hearts', 'diamonds'];
  const black = ['clubs', 'spades'];
  return (red.includes(s1) && black.includes(s2)) || (red.includes(s2) && black.includes(s1));
}

function initGame() {
   moveCount = 0;
updateMovesDisplay();
  deck = createDeck();
  shuffle(deck);
  waste = [];
  stock = [...deck];
  foundations = { hearts: [], diamonds: [], clubs: [], spades: [] };
  tableau = [[], [], [], [], [], [], []];
  dealTableau();
  render();
  stopTimer();
  startTimer();
}

function dealTableau() {
  for (let col = 0; col < 7; col++) {
    for (let j = 0; j <= col; j++) {
      const card = stock.pop();
      card.faceUp = (j === col);
      tableau[col].push(card);
    }
  }
}

function render() {
  const stockDiv = document.getElementById('stock');
  const wasteDiv = document.getElementById('waste');
  const foundationsDivs = document.querySelectorAll('.foundation');
  const tableauCols = document.querySelectorAll('.tableau-column');

  stockDiv.innerHTML = '';
  wasteDiv.innerHTML = '';
  foundationsDivs.forEach(div => div.innerHTML = '');
  tableauCols.forEach(div => div.innerHTML = '');

  if (stock.length > 0) {
    const cardEl = makeCardElement(null, false, true);
    stockDiv.appendChild(cardEl);
  } else if (waste.length > 0) {
    const placeholder = document.createElement('div');
    placeholder.classList.add('empty-stock');
    placeholder.textContent = '↻';
    placeholder.style.fontSize = '24px';
    placeholder.style.color = '#f4f2f2ff';
    placeholder.style.textAlign = 'center';
    placeholder.style.lineHeight = '100px';
    stockDiv.appendChild(placeholder);
  }

  if (stock.length > 0 || waste.length > 0) {
    stockDiv.style.cursor = 'pointer';
    stockDiv.onclick = () => drawFromStock();
  } else {
    stockDiv.style.cursor = 'default';
    stockDiv.onclick = null;
  }

  if (waste.length > 0) {
    const top = waste[waste.length - 1];
    const elm = makeCardElement(top, true, false);
    wasteDiv.appendChild(elm);
    elm.draggable = true;
    elm.addEventListener('dragstart', ev => {
      beginDrag({ cards: [top], from: { type: 'waste' }, fromPile: waste.length - 1 }, ev);
    });
    elm.addEventListener('click', () => {
      tryMoveFromWaste(top);
    });
  }

  foundationsDivs.forEach(div => {
    const suit = div.dataset.suit;
    const pile = foundations[suit];
    if (pile.length > 0) {
      const top = pile[pile.length - 1];
      const elm = makeCardElement(top, true, false);
      div.appendChild(elm);
    }
    div.addEventListener('dragover', ev => ev.preventDefault());
    div.addEventListener('drop', ev => {
      ev.preventDefault();
      if (dragData) {
        tryMoveToFoundation(dragData, suit);
      }
    });
  });

  tableauCols.forEach((div, colIndex) => {
    const pile = tableau[colIndex];
    pile.forEach((card, idx) => {
      const elm = makeCardElement(card, card.faceUp, false);
      elm.style.top = `${idx * 25}px`;
      elm.draggable = card.faceUp;
      div.appendChild(elm);

      if (card.faceUp) {
        elm.addEventListener('dragstart', ev => {
          const moveCards = pile.slice(idx);
          beginDrag({ cards: moveCards, from: { type: 'tableau', col: colIndex }, fromIndex: idx }, ev);
        });
        elm.addEventListener('click', () => {
          tryMoveFromTableau(colIndex, idx);
        });
      }
    });

    div.addEventListener('dragover', ev => ev.preventDefault());
    div.addEventListener('drop', ev => {
      ev.preventDefault();
      if (dragData) {
        tryMoveToTableau(dragData, colIndex);
      }
    });
  });
}

function getSuitSymbol(suit) {
  return {
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
    spades: '♠'
  }[suit];
}

function makeCardElement(cardObj, faceUp, isBack = false) {
  const div = document.createElement('div');
  div.classList.add('card');
  if (isBack || !faceUp) {
    div.classList.add('back');
    return div;
  }
  if (['hearts', 'diamonds'].includes(cardObj.suit)) {
    div.classList.add('red');
  }

  const cornerTop = document.createElement('div');
  cornerTop.style.position = 'absolute';
  cornerTop.style.top = '6px';
  cornerTop.style.left = '6px';
  cornerTop.style.fontSize = '16px';
  cornerTop.innerHTML = `<div>${cardObj.rank}</div><div>${getSuitSymbol(cardObj.suit)}</div>`;

  const cornerBottom = document.createElement('div');
  cornerBottom.style.position = 'absolute';
  cornerBottom.style.bottom = '6px';
  cornerBottom.style.right = '6px';
  cornerBottom.style.transform = 'rotate(180deg)';
  cornerBottom.style.fontSize = '16px';
  cornerBottom.innerHTML = `<div>${cardObj.rank}</div><div>${getSuitSymbol(cardObj.suit)}</div>`;

  div.appendChild(cornerTop);
  div.appendChild(cornerBottom);

  const center = document.createElement('div');
  center.style.position = 'absolute';
  center.style.top = '50%';
  center.style.left = '50%';
  center.style.transform = 'translate(-50%, -50%)';
  center.style.textAlign = 'center';

  if (['K', 'Q', 'J'].includes(cardObj.rank)) {
    center.innerHTML = `<div style="font-size: 36px;">${cardObj.rank} ${getSuitSymbol(cardObj.suit)}</div>`;
  } else if (cardObj.rank === 'A') {
    center.innerHTML = `<div style="font-size: 48px;">${getSuitSymbol(cardObj.suit)}</div>`;
  } else {
    center.innerHTML = `<div style="font-size: 24px;">${cardObj.rank} ${getSuitSymbol(cardObj.suit)}</div>`;
  }

  div.appendChild(center);

  return div;
}

function drawFromStock() {
  if (stock.length === 0) {
    if (waste.length === 0) {
      stopTimer();
      alert('No more cards to draw! Restarting game...');
      initGame();
      return;
    }
    while (waste.length > 0) {
      const c = waste.pop();
      c.faceUp = false;
      stock.push(c);
    }
  } else {
    const c = stock.pop();
    c.faceUp = true;
    waste.push(c);

    moveHistory.push({ action: 'stockToWaste', card: c });
    moveCount++;
    updateMovesDisplay();
  }
  render();
  checkStopTimerCondition();
}


function tryMoveFromWaste(card) {
  if (canMoveToFoundation(card)) {
    moveWasteToFoundation();
  } else {
    for (let col = 0; col < tableau.length; col++) {
      if (tableau[col].length === 0) continue;
      if (canMoveToTableau(card, tableau[col][tableau[col].length - 1])) {
        moveWasteToTableau(col);
        break;
      }
    }
  }
  render();
  checkStopTimerCondition();
}

function tryMoveFromTableau(col, idx) {
  const pile = tableau[col];
  const moveCards = pile.slice(idx);
  const bottomCard = moveCards[0];

  if (moveCards.length === 1 && canMoveToFoundation(bottomCard)) {
    moveTableauToFoundation(col);
  } else {
    for (let dest = 0; dest < tableau.length; dest++) {
      if (dest === col) continue;
      const destPile = tableau[dest];
      if (destPile.length === 0) {
        if (bottomCard.rank === 'K') {
          moveTableauToTableau(col, idx, dest);
          break;
        }
      } else {
        const destTop = destPile[destPile.length - 1];
        if (destTop.faceUp && canMoveToTableau(bottomCard, destTop)) {
          moveTableauToTableau(col, idx, dest);
          break;
        }
      }
    }
  }
  render();
  checkStopTimerCondition();
}

function canMoveToFoundation(card) {
  const suitPile = foundations[card.suit];
  if (suitPile.length === 0) {
    return card.rank === 'A';
  } else {
    const top = suitPile[suitPile.length - 1];
    return getRankValue(card.rank) === getRankValue(top.rank) + 1;
  }
}

function canMoveToTableau(cardBottom, destTop) {
  return isOppositeColor(cardBottom.suit, destTop.suit) && getRankValue(cardBottom.rank) === getRankValue(destTop.rank) - 1;
}

function moveWasteToFoundation() {
  const card = waste.pop();
  foundations[card.suit].push(card);
  moveHistory.push({ action: 'wasteToFoundation', card: card });
  checkStopTimerCondition();
  moveCount++;
  updateMovesDisplay();
}

function moveWasteToTableau(destCol) {
  const card = waste.pop();
  tableau[destCol].push(card);
  moveHistory.push({ action: 'wasteToTableau', card: card, destCol: destCol });
  checkStopTimerCondition();
  moveCount++;
  updateMovesDisplay();
}

function moveTableauToFoundation(fromCol) {
  const card = tableau[fromCol].pop();
  foundations[card.suit].push(card);

  const pile = tableau[fromCol];
  if (pile.length > 0) {
    const last = pile[pile.length - 1];
    if (!last.faceUp) last.faceUp = true;
  }

  moveHistory.push({ action: 'tableauToFoundation', card: card, fromCol: fromCol });
  checkStopTimerCondition();
  moveCount++;
  updateMovesDisplay();
}

function moveTableauToTableau(fromCol, fromIdx, destCol) {
  const moveCards = tableau[fromCol].slice(fromIdx);
  tableau[destCol] = tableau[destCol].concat(moveCards);
  tableau[fromCol] = tableau[fromCol].slice(0, fromIdx);

  const pile = tableau[fromCol];
  if (pile.length > 0) {
    const last = pile[pile.length - 1];
    if (!last.faceUp) last.faceUp = true;
  }

  moveHistory.push({ action: 'tableauToTableau', cards: moveCards, fromCol: fromCol, fromIdx: fromIdx, destCol: destCol });
  checkStopTimerCondition();
  moveCount++;
  updateMovesDisplay();
}

function undoMove() {
  if (moveHistory.length === 0) {
    alert('No moves to undo!');
    return;
  }

  const lastMove = moveHistory.pop();

  switch (lastMove.action) {
    case 'wasteToFoundation':
      foundations[lastMove.card.suit].pop();
      waste.push(lastMove.card);
      break;

    case 'wasteToTableau':
      tableau[lastMove.destCol].pop();
      waste.push(lastMove.card);
      break;

    case 'tableauToFoundation':
      foundations[lastMove.card.suit].pop();
      tableau[lastMove.fromCol].push(lastMove.card);
      break;

    case 'tableauToTableau':
      tableau[lastMove.destCol].splice(-lastMove.cards.length);
      tableau[lastMove.fromCol] = tableau[lastMove.fromCol].slice(0, lastMove.fromIdx).concat(lastMove.cards);
      break;

    default:
      console.error('Unknown move to undo:', lastMove);
  }

  moveCount = Math.max(0, moveCount - 1);
  updateMovesDisplay();
  render();
  checkStopTimerCondition();
}

function beginDrag(data, event) {
  dragData = data;
  event.dataTransfer.setData('text/plain', 'dragging');
  event.dataTransfer.effectAllowed = 'move';
}

function tryMoveToFoundation(drag, destSuit) {
  if (drag.cards.length === 1) {
    const card = drag.cards[0];
    if (card.suit === destSuit && canMoveToFoundation(card)) {
      if (drag.from.type === 'waste') {
        waste.pop();
        moveHistory.push({ action: 'wasteToFoundation', card: card });
      } else if (drag.from.type === 'tableau') {
        tableau[drag.from.col].splice(drag.fromIndex, 1);
        const pile = tableau[drag.from.col];
        if (pile.length > 0) {
          const last = pile[pile.length - 1];
          if (!last.faceUp) last.faceUp = true;
        }
        moveHistory.push({ action: 'tableauToFoundation', card: card, fromCol: drag.from.col });
      }
      foundations[destSuit].push(card);
      dragData = null;
      moveCount++;
      updateMovesDisplay();
      render();
      checkStopTimerCondition();
      return true;
    }
  }
  return false;
}

function tryMoveToTableau(drag, destCol) {
  const destPile = tableau[destCol];
  const firstCard = drag.cards[0];

  if (destPile.length === 0) {
    if (firstCard.rank === 'K') {
      removeFromSource(drag);
      tableau[destCol] = tableau[destCol].concat(drag.cards);
      moveHistory.push({ action: 'tableauToTableau', cards: drag.cards, fromCol: drag.from.col, fromIdx: drag.fromIndex, destCol: destCol });
      dragData = null;
      moveCount++;
      updateMovesDisplay();
      render();
      checkStopTimerCondition();
      return true;
    }
  } else {
    const destTop = destPile[destPile.length - 1];
    if (destTop.faceUp && canMoveToTableau(firstCard, destTop)) {
      removeFromSource(drag);
      tableau[destCol] = tableau[destCol].concat(drag.cards);
      moveHistory.push({ action: 'tableauToTableau', cards: drag.cards, fromCol: drag.from.col, fromIdx: drag.fromIndex, destCol: destCol });
      dragData = null;
      moveCount++;
      updateMovesDisplay();
      render();
      checkStopTimerCondition();
      return true;
    }
  }
  return false;
}

 function removeFromSource(drag) {
  if (drag.from.type === 'waste') {
    waste.pop();
  } else if (drag.from.type === 'tableau') {
    tableau[drag.from.col].splice(drag.fromIndex, tableau[drag.from.col].length - drag.fromIndex);
    const pile = tableau[drag.from.col];
    if (pile.length > 0) {
      const last = pile[pile.length - 1];
      if (!last.faceUp) last.faceUp = true;
    }
  }
}

 document.addEventListener('DOMContentLoaded', () => { 
   initGame(); 
   const newGameBtn = document.getElementById('new-game'); 
   newGameBtn.addEventListener('click', () => { stopTimer(); 
      initGame(); }); }); 
   const stopTimerBtn = document.getElementById('stop-timer'); 
   stopTimerBtn.addEventListener('click', () => { stopTimer(); });







      