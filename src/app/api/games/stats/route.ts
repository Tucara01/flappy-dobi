import { NextRequest, NextResponse } from 'next/server';
import { getDatabaseStats } from '~/lib/db';

/**
 * GET /api/games/stats - Obtiene estadísticas de la base de datos
 */
export async function GET(request: NextRequest) {
  try {
    const stats = getDatabaseStats();
    
    return NextResponse.json({
      success: true,
      stats,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error getting database stats:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
