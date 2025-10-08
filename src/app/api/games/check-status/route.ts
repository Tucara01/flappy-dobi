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

    if (!gameId) {
      return NextResponse.json(
        { error: 'gameId parameter is required' },
        { status: 400 }
      );
    }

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

  } catch (error) {
    console.error('Error checking game status:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
