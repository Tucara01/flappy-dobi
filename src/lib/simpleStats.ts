/**
 * Sistema simple de estadísticas usando localStorage
 * Almacena las estadísticas del jugador de forma local y persistente
 */

export interface PlayerStats {
  totalGames: number;
  bestScore: number;
  gamesWon: number;
  totalScore: number;
  lastUpdated: number;
}

export interface GameHistory {
  id: string;
  mode: 'practice' | 'bet';
  score: number;
  won: boolean;
  timestamp: number;
  gameId?: number; // For bet mode games
}

const STORAGE_KEY = 'flappy-dobi-stats';
const HISTORY_STORAGE_KEY = 'flappy-dobi-history';

/**
 * Obtiene las estadísticas del jugador desde localStorage
 */
export function getPlayerStats(playerAddress: string): PlayerStats {
  try {
    const stored = localStorage.getItem(`${STORAGE_KEY}-${playerAddress}`);
    if (stored) {
      const stats = JSON.parse(stored) as PlayerStats;
      return stats;
    }
  } catch (error) {
    console.warn('Error loading player stats:', error);
  }
  
  // Retornar estadísticas por defecto si no hay datos
  return {
    totalGames: 0,
    bestScore: 0,
    gamesWon: 0,
    totalScore: 0,
    lastUpdated: Date.now()
  };
}

/**
 * Guarda las estadísticas del jugador en localStorage
 */
export function savePlayerStats(playerAddress: string, stats: PlayerStats): void {
  try {
    const statsToSave = {
      ...stats,
      lastUpdated: Date.now()
    };
    localStorage.setItem(`${STORAGE_KEY}-${playerAddress}`, JSON.stringify(statsToSave));
  } catch (error) {
    console.warn('Error saving player stats:', error);
  }
}

/**
 * Actualiza las estadísticas cuando se completa un juego
 */
export function updatePlayerStats(
  playerAddress: string, 
  score: number, 
  won: boolean = false
): PlayerStats {
  const currentStats = getPlayerStats(playerAddress);
  
  const newStats: PlayerStats = {
    totalGames: currentStats.totalGames + 1,
    bestScore: Math.max(currentStats.bestScore, score),
    gamesWon: currentStats.gamesWon + (won ? 1 : 0),
    totalScore: currentStats.totalScore + score,
    lastUpdated: Date.now()
  };
  
  savePlayerStats(playerAddress, newStats);
  return newStats;
}

/**
 * Resetea las estadísticas del jugador
 */
export function resetPlayerStats(playerAddress: string): void {
  const defaultStats: PlayerStats = {
    totalGames: 0,
    bestScore: 0,
    gamesWon: 0,
    totalScore: 0,
    lastUpdated: Date.now()
  };
  
  savePlayerStats(playerAddress, defaultStats);
}

/**
 * Obtiene estadísticas globales (todos los jugadores)
 */
export function getAllPlayerStats(): { [playerAddress: string]: PlayerStats } {
  const allStats: { [playerAddress: string]: PlayerStats } = {};
  
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_KEY)) {
        const playerAddress = key.replace(`${STORAGE_KEY}-`, '');
        const stats = getPlayerStats(playerAddress);
        allStats[playerAddress] = stats;
      }
    }
  } catch (error) {
    console.warn('Error loading all player stats:', error);
  }
  
  return allStats;
}

// --- Game History Functions ---

/**
 * Adds a game to the player's history
 */
export function addGameToHistory(
  playerAddress: string,
  mode: 'practice' | 'bet',
  score: number,
  won: boolean,
  gameId?: number
): void {
  try {
    const gameHistory: GameHistory = {
      id: `${playerAddress}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      mode,
      score,
      won,
      timestamp: Date.now(),
      gameId
    };

    // Get existing history
    const allHistory = getAllGameHistory();
    const playerHistory = allHistory[playerAddress.toLowerCase()] || [];
    
    // Add new game and keep only last 50 games
    const updatedHistory = [gameHistory, ...playerHistory].slice(0, 50);
    
    // Save back to localStorage
    allHistory[playerAddress.toLowerCase()] = updatedHistory;
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(allHistory));
    
    console.log('Game added to history:', gameHistory);
  } catch (error) {
    console.warn('Error adding game to history:', error);
  }
}

/**
 * Gets game history for a specific player
 */
export function getPlayerGameHistory(playerAddress: string): GameHistory[] {
  try {
    const allHistory = getAllGameHistory();
    return allHistory[playerAddress.toLowerCase()] || [];
  } catch (error) {
    console.warn('Error loading player game history:', error);
    return [];
  }
}

/**
 * Gets all game history from localStorage
 */
export function getAllGameHistory(): { [playerAddress: string]: GameHistory[] } {
  try {
    const stored = localStorage.getItem(HISTORY_STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch (error) {
    console.warn('Error loading all game history:', error);
    return {};
  }
}

/**
 * Clears game history for a specific player
 */
export function clearPlayerGameHistory(playerAddress: string): void {
  try {
    const allHistory = getAllGameHistory();
    delete allHistory[playerAddress.toLowerCase()];
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(allHistory));
  } catch (error) {
    console.warn('Error clearing player game history:', error);
  }
}
