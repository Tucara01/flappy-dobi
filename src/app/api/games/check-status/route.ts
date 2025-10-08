import { NextRequest, NextResponse } from 'next/server';
import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
import { getBetGame } from '~/lib/db';

// Configuración del contrato
const CONTRACT_ADDRESS = "0x081bee6c172B4E25A225e29810686343787cED1F";

// ABI del contrato FlappyDobiVsScore
const CONTRACT_ABI = [
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "gameId",
        "type": "uint256"
      }
    ],
    "name": "games",
    "outputs": [
      {
        "internalType": "address",
        "name": "player",
        "type": "address"
      },
      {
        "internalType": "uint8",
        "name": "status",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

const publicClient = createPublicClient({
  chain: base,
  transport: http(process.env.BASE_RPC_URL || 'https://mainnet.base.org'),
});

/**
 * GET /api/games/check-status - Verifica el estado de un juego
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const gameId = searchParams.get('gameId');
    const playerAddress = searchParams.get('playerAddress');

    // Si se proporciona gameId, verificar ese juego específico
    if (gameId) {
      console.log(`🔍 Checking status for game ${gameId}`);

      // Leer del smart contract
      const contractData = await publicClient.readContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'games',
        args: [BigInt(gameId)],
      });

      // Leer de la base de datos local
      const dbGame = getBetGame(parseInt(gameId));

      const statusNames = ['Pending', 'Won', 'Lost', 'Claimed'];
      const contractStatus = statusNames[Number(contractData[1])];

      const result = {
        gameId: parseInt(gameId),
        contract: {
          player: contractData[0],
          status: contractStatus,
          statusCode: Number(contractData[1])
        },
        database: dbGame ? {
          playerAddress: dbGame.playerAddress,
          status: dbGame.status,
          score: dbGame.score,
          result: dbGame.result,
          createdAt: new Date(dbGame.createdAt).toISOString()
        } : null,
        isResolved: Number(contractData[1]) > 0, // 0 = Pending, >0 = Resolved
      };

      console.log(`✅ Game ${gameId} status:`, result);

      return NextResponse.json({
        success: true,
        game: result
      });
    }

    // Si se proporciona playerAddress, buscar todos los juegos de ese jugador
    if (playerAddress) {
      // Obtener todos los juegos de bet
      const betResponse = await fetch(`${process.env.NEXT_PUBLIC_URL || 'http://localhost:3000'}/api/games/bet`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      let allBetGames = [];
      if (betResponse.ok) {
        const betData = await betResponse.json();
        allBetGames = betData.games || [];
      }

      // Filtrar juegos del jugador específico
      const playerGames = allBetGames.filter((game: any) => 
        game.playerAddress && game.playerAddress.toLowerCase() === playerAddress.toLowerCase()
      );

      return NextResponse.json({
        success: true,
        playerAddress,
        betGames: playerGames,
        totalGames: playerGames.length,
        summary: {
          activeGames: playerGames.filter((g: any) => g.status === 'active' || g.status === 'Pending').length,
          wonGames: playerGames.filter((g: any) => g.status === 'Won' || g.status === 'won').length,
          lostGames: playerGames.filter((g: any) => g.status === 'Lost' || g.status === 'lost').length,
          completedGames: playerGames.filter((g: any) => g.status === 'completed' || g.status === 'Won' || g.status === 'Lost').length
        }
      });
    }

    // Si no se proporciona ni gameId ni playerAddress, devolver error
    return NextResponse.json(
      { success: false, error: 'Game ID or Player Address is required' },
      { status: 400 }
    );

  } catch (error) {
    console.error('Error checking game status:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}