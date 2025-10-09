"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { getPlayerStats, getPlayerGameHistory, GameHistory } from "../../../lib/simpleStats";

interface HistoryTabProps {
  setActiveTab: (tab: any) => void;
}

/**
 * HistoryTab component displays the game history for the connected wallet.
 * 
 * Shows the last 10 games (both practice and bet mode) with details like
 * score, mode, win/loss status, and timestamp.
 * 
 * @example
 * ```tsx
 * <HistoryTab setActiveTab={setActiveTab} />
 * ```
 */
export function HistoryTab({ setActiveTab }: HistoryTabProps) {
  const { address, isConnected } = useAccount();
  const [gameHistory, setGameHistory] = useState<GameHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load game history from localStorage
  useEffect(() => {
    if (address) {
      loadGameHistory();
    } else {
      setGameHistory([]);
      setIsLoading(false);
    }
  }, [address]);

  const loadGameHistory = () => {
    try {
      setIsLoading(true);
      
      if (!address) {
        setGameHistory([]);
        return;
      }
      
      // Get games for this specific address using the new function
      const addressGames = getPlayerGameHistory(address);
      
      // Sort by timestamp (newest first) and take last 10
      const sortedGames = addressGames
        .sort((a: GameHistory, b: GameHistory) => b.timestamp - a.timestamp)
        .slice(0, 10);
      
      setGameHistory(sortedGames);
    } catch (error) {
      console.error('Error loading game history:', error);
      setGameHistory([]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${diffInHours}h ago`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays}d ago`;
    }
  };

  const getModeIcon = (mode: 'practice' | 'bet') => {
    return mode === 'practice' ? '🎯' : '💰';
  };

  const getModeColor = (mode: 'practice' | 'bet') => {
    return mode === 'practice' 
      ? 'from-cyan-500 to-blue-600' 
      : 'from-purple-500 to-pink-600';
  };

  const getResultIcon = (won: boolean) => {
    return won ? '🏆' : '💥';
  };

  const getResultColor = (won: boolean) => {
    return won ? 'text-green-400' : 'text-red-400';
  };

  if (!isConnected) {
    return (
      <div className="space-y-6 px-4">
        <div className="text-center space-y-4">
          <div className="text-6xl">📊</div>
          <h2 className="text-3xl font-bold text-white">Game History</h2>
          <p className="text-gray-300 text-lg">
            Connect your wallet to view your game history
          </p>
          <button
            onClick={() => setActiveTab('wallet')}
            className="bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white font-bold py-3 px-6 rounded-xl transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Connect Wallet
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6 px-4">
        <div className="text-center space-y-4">
          <div className="text-6xl">📊</div>
          <h2 className="text-3xl font-bold text-white">Game History</h2>
          <p className="text-gray-300 text-lg">Loading your games...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 px-4">
      {/* Header */}
      <div className="text-center space-y-4">
        <div className="text-6xl">📊</div>
        <h2 className="text-3xl font-bold text-white">Game History</h2>
        <p className="text-gray-300 text-lg">
          Your last 10 games
        </p>
      </div>

      {/* Game List */}
      {gameHistory.length === 0 ? (
        <div className="text-center space-y-4 py-8">
          <div className="text-4xl">🎮</div>
          <h3 className="text-xl font-semibold text-white">No games yet</h3>
          <p className="text-gray-400">
            Start playing to see your game history here
          </p>
          <button
            onClick={() => setActiveTab('home')}
            className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-bold py-3 px-6 rounded-xl transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Start Playing
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {gameHistory.map((game, index) => (
            <div
              key={game.id}
              className={`bg-gradient-to-r ${getModeColor(game.mode)} rounded-xl p-4 shadow-lg`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="text-2xl">
                    {getModeIcon(game.mode)}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-white font-semibold capitalize">
                        {game.mode} Mode
                      </span>
                      {game.gameId && (
                        <span className="text-xs bg-white bg-opacity-20 px-2 py-1 rounded-full text-white">
                          #{game.gameId}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-white text-opacity-80">
                      {formatTimestamp(game.timestamp)}
                    </div>
                  </div>
                </div>
                
                <div className="text-right">
                  <div className="flex items-center space-x-2">
                    <span className="text-2xl">
                      {getResultIcon(game.won)}
                    </span>
                    <div>
                      <div className={`text-2xl font-bold ${getResultColor(game.won)}`}>
                        {game.score}
                      </div>
                      <div className="text-xs text-white text-opacity-80">
                        {game.won ? 'Won' : 'Lost'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      <div className="text-center space-y-3">
        <button
          onClick={() => setActiveTab('home')}
          className="w-full bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 text-white font-bold py-3 px-6 rounded-xl transition-all duration-300 transform hover:scale-105 shadow-lg"
        >
          <div className="flex items-center justify-center space-x-2">
            <span className="text-xl">🏠</span>
            <span>Back to Home</span>
          </div>
        </button>
      </div>
    </div>
  );
}
