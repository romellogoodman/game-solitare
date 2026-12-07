// Card constants and helpers.

/**
 * @typedef {Object} Card
 * @property {string} id        rank char + suit letter, e.g. 'AS', 'TH'
 * @property {'spades'|'hearts'|'diamonds'|'clubs'} suit
 * @property {number} rank      1..13
 * @property {boolean} faceUp
 */

/** Foundation pile order. */
export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs']
export const SUIT_LETTERS = { spades: 'S', hearts: 'H', diamonds: 'D', clubs: 'C' }
export const SUIT_SYMBOLS = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' }
export const RANK_CHARS = 'A23456789TJQK'

const RANK_NAMES = [
  'ace', 'two', 'three', 'four', 'five', 'six', 'seven',
  'eight', 'nine', 'ten', 'jack', 'queen', 'king',
]

export function cardColor(card) {
  return card.suit === 'hearts' || card.suit === 'diamonds' ? 'red' : 'black'
}

export function rankLabel(rank) {
  if (rank === 1) return 'A'
  if (rank >= 11) return 'JQK'[rank - 11]
  return String(rank)
}

export function cardLabel(card) {
  return rankLabel(card.rank) + SUIT_SYMBOLS[card.suit]
}

export function cardName(card) {
  return `${RANK_NAMES[card.rank - 1]} of ${card.suit}`
}

/** @returns {Card} */
export function makeCard(rank, suit, faceUp = false) {
  return { id: RANK_CHARS[rank - 1] + SUIT_LETTERS[suit], suit, rank, faceUp }
}

/** The 52 cards in canonical order (suit by suit, ace to king), all face down. */
export function createDeck() {
  const deck = []
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) deck.push(makeCard(rank, suit))
  }
  return deck
}
