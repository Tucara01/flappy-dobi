import { NextRequest, NextResponse } from 'next/server';
import { getAllBetGames } from '~/lib/db';

/**
 * GET /api/games/bet/debug - Debug endpoint para ver todos los juegos registrados
 */
export async function GET(request: NextRequest) {
  try {
    // Obtener todos los juegos de la base de datos
    const allGames = getAllBetGames().map(game => ({
      ...game,
      createdAt: new Date(game.createdAt).toISOString()
    }));

    return NextResponse.json({
      success: true,
      totalGames: allGames.length,
      games: allGames,
      debugInfo: {
        timestamp: new Date().toISOString(),
        message: 'All registered bet games from database'
      }
    });

  } catch (error) {
    console.error('Error in debug endpoint:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
