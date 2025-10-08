import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

// Tipo para los juegos de apuestas
export type BetGame = {
  gameId: number;
  playerAddress: string;
  contractHash: string;
  mode: string;
  status: string;
  createdAt: number;
  score?: number;
  result?: 'won' | 'lost';
};

// Ruta del archivo de base de datos JSON
const DB_FILE_PATH = join(process.cwd(), 'data', 'bet-games.json');

/**
 * Asegura que el directorio data existe
 */
function ensureDataDir(): void {
  const dataDir = join(process.cwd(), 'data');
  if (!existsSync(dataDir)) {
    const fs = require('fs');
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

/**
 * Lee todos los juegos del archivo JSON
 */
function readGames(): BetGame[] {
  ensureDataDir();
  
  if (!existsSync(DB_FILE_PATH)) {
    writeFileSync(DB_FILE_PATH, JSON.stringify([], null, 2));
    return [];
  }
  
  try {
    const data = readFileSync(DB_FILE_PATH, 'utf8');
    return JSON.parse(data) as BetGame[];
  } catch (error) {
    console.error('Error reading games from file:', error);
    return [];
  }
}

/**
 * Escribe todos los juegos al archivo JSON
 */
function writeGames(games: BetGame[]): void {
  ensureDataDir();
  
  try {
    writeFileSync(DB_FILE_PATH, JSON.stringify(games, null, 2));
  } catch (error) {
    console.error('Error writing games to file:', error);
  }
}

/**
 * Registra un nuevo juego en la base de datos
 */
export function createBetGame(game: Omit<BetGame, 'score' | 'result'>): void {
  const games = readGames();
  
  // Verificar si el juego ya existe
  const existingIndex = games.findIndex(g => g.gameId === game.gameId);
  
  if (existingIndex >= 0) {
    // Actualizar juego existente
    games[existingIndex] = {
      ...games[existingIndex],
      ...game
    };
    console.log(`🔄 Game ${game.gameId} updated in database`);
  } else {
    // Crear nuevo juego
    games.push({
      ...game,
      score: undefined,
      result: undefined
    });
    console.log(`✅ Game ${game.gameId} created in database`);
  }
  
  writeGames(games);
}

/**
 * Obtiene un juego por su ID
 */
export function getBetGame(gameId: number): BetGame | null {
  const games = readGames();
  return games.find(g => g.gameId === gameId) || null;
}

/**
 * Actualiza un juego existente
 */
export function updateBetGame(gameId: number, updates: Partial<BetGame>): void {
  const games = readGames();
  const gameIndex = games.findIndex(g => g.gameId === gameId);
  
  if (gameIndex === -1) {
    console.error(`Game ${gameId} not found for update`);
    return;
  }
  
  games[gameIndex] = {
    ...games[gameIndex],
    ...updates
  };
  
  writeGames(games);
  console.log(`✅ Game ${gameId} updated in database`);
}

/**
 * Obtiene todos los juegos
 */
export function getAllBetGames(): BetGame[] {
  return readGames().sort((a, b) => b.createdAt - a.createdAt); // Más recientes primero
}

/**
 * Obtiene los juegos de un jugador
 */
export function getPlayerBetGames(playerAddress: string): BetGame[] {
  const games = readGames();
  return games
    .filter(g => g.playerAddress.toLowerCase() === playerAddress.toLowerCase())
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Elimina un juego por su ID
 */
export function deleteBetGame(gameId: number): void {
  const games = readGames();
  const filteredGames = games.filter(g => g.gameId !== gameId);
  
  if (filteredGames.length === games.length) {
    console.error(`Game ${gameId} not found for deletion`);
    return;
  }
  
  writeGames(filteredGames);
  console.log(`🗑️ Game ${gameId} deleted from database`);
}

/**
 * Obtiene estadísticas de la base de datos
 */
export function getDatabaseStats(): {
  totalGames: number;
  activeGames: number;
  completedGames: number;
  wonGames: number;
  lostGames: number;
} {
  const games = readGames();
  
  return {
    totalGames: games.length,
    activeGames: games.filter(g => g.status === 'active').length,
    completedGames: games.filter(g => g.status === 'completed').length,
    wonGames: games.filter(g => g.result === 'won').length,
    lostGames: games.filter(g => g.result === 'lost').length,
  };
}