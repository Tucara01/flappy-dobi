import { NextRequest, NextResponse } from 'next/server';
import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';

// Configuración del contrato
const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x081bee6c172B4E25A225e29810686343787cED1F";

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
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "player",
        "type": "address"
      }
    ],
    "name": "activeGameOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

// Cliente público para leer del contrato
const publicClient = createPublicClient({
  chain: base,
  transport: http(process.env.BASE_RPC_URL || 'https://mainnet.base.org'),
});

/**
 * GET /api/games/debug-contract?gameId=123&playerAddress=0x...
 * Debug endpoint para verificar el estado del contrato
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const gameId = searchParams.get('gameId');
    const playerAddress = searchParams.get('playerAddress');

    console.log(`🔍 DEBUG CONTRACT - gameId: ${gameId}, playerAddress: ${playerAddress}`);

    const result: any = {
      contractAddress: CONTRACT_ADDRESS,
      gameId: gameId ? parseInt(gameId) : null,
      playerAddress,
      timestamp: new Date().toISOString()
    };

    // Si se proporciona gameId, leer el estado del juego
    if (gameId) {
      try {
        console.log(`📋 Reading game data for gameId: ${gameId}`);
        const gameData = await publicClient.readContract({
          address: CONTRACT_ADDRESS as `0x${string}`,
          abi: CONTRACT_ABI,
          functionName: 'games',
          args: [BigInt(gameId)],
        });

        const statusNames = ['Pending', 'Won', 'Lost', 'Claimed'];
        const status = statusNames[Number(gameData[1])];

        result.gameData = {
          player: gameData[0],
          status: status,
          statusCode: Number(gameData[1]),
          raw: gameData
        };

        console.log(`✅ Game data retrieved:`, result.gameData);
      } catch (error) {
        console.error(`❌ Error reading game data:`, error);
        result.gameDataError = error instanceof Error ? error.message : 'Unknown error';
      }
    }

    // Si se proporciona playerAddress, leer el juego activo
    if (playerAddress) {
      try {
        console.log(`👤 Reading active game for player: ${playerAddress}`);
        const activeGameId = await publicClient.readContract({
          address: CONTRACT_ADDRESS as `0x${string}`,
          abi: CONTRACT_ABI,
          functionName: 'activeGameOf',
          args: [playerAddress as `0x${string}`],
        });

        result.activeGameId = Number(activeGameId);
        console.log(`✅ Active game ID: ${result.activeGameId}`);
      } catch (error) {
        console.error(`❌ Error reading active game:`, error);
        result.activeGameError = error instanceof Error ? error.message : 'Unknown error';
      }
    }

    return NextResponse.json({
      success: true,
      debug: result
    });

  } catch (error) {
    console.error('❌ Error in debug endpoint:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}
