import { NextRequest, NextResponse } from 'next/server';
import { createWalletClient, createPublicClient, http, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { WIN_THRESHOLD } from '~/lib/constants';
import { createBetGame, getBetGame, updateBetGame, getAllBetGames } from '~/lib/db';

// Configuración del contrato
const CONTRACT_ADDRESS = "0x081bee6c172B4E25A225e29810686343787cED1F";

// ABI del contrato FlappyDobiVsScore (incluye eventos para búsqueda de hash)
const CONTRACT_ABI = [
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "gameId",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "won",
        "type": "bool"
      }
    ],
    "name": "setResult",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "gameId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "player",
        "type": "address"
      }
    ],
    "name": "GameCreated",
    "type": "event"
  }
] as const;

// Validar variables de entorno
const ownerPrivateKey = process.env.OWNER_PRIVATE_KEY;
const baseRpcUrl = process.env.BASE_RPC_URL || 'https://base-mainnet.g.alchemy.com/v2/aBT-SG-7Hyy4mOqFF1iBF';

if (!ownerPrivateKey) {
  throw new Error('OWNER_PRIVATE_KEY is not defined in environment variables');
}

// CONTRACT_ADDRESS is now hardcoded, no need to check environment variable

// Validar y formatear la private key
function validateAndFormatPrivateKey(privateKey: string): `0x${string}` {
  const cleanKey = privateKey.trim();
  const formattedKey = cleanKey.startsWith('0x') ? cleanKey : `0x${cleanKey}`;
  
  if (formattedKey.length !== 66) {
    throw new Error(`Invalid private key length: expected 66 characters (including 0x), got ${formattedKey.length}`);
  }
  
  const hexPattern = /^0x[0-9a-fA-F]{64}$/;
  if (!hexPattern.test(formattedKey)) {
    throw new Error('Invalid private key format: must be 64 hexadecimal characters with 0x prefix');
  }
  
  return formattedKey as `0x${string}`;
}

// Crear cuenta desde la private key
let account: ReturnType<typeof privateKeyToAccount>;
try {
  const validPrivateKey = validateAndFormatPrivateKey(ownerPrivateKey);
  account = privateKeyToAccount(validPrivateKey);
} catch (error) {
  throw new Error(`Invalid OWNER_PRIVATE_KEY: ${error}`);
}

// Cliente para transacciones (con cuenta que puede firmar)
const walletClient = createWalletClient({
  account,
  chain: base,
  transport: http(baseRpcUrl),
});

// Cliente para consultas
const publicClient = createPublicClient({
  chain: base,
  transport: http(baseRpcUrl),
});

/**
 * Busca el hash de la transacción que creó un juego específico
 * Busca en los eventos GameCreated del contrato
 */
async function findGameCreationHash(gameId: number, playerAddress: string): Promise<string | null> {
  try {
    console.log(`🔍 Buscando hash de creación para game ${gameId}, player: ${playerAddress}`);
    
    // Buscar eventos GameCreated para este juego
    // Buscamos en los últimos 10000 bloques (aproximadamente 1 día en Base)
    const currentBlock = await publicClient.getBlockNumber();
    const fromBlock = currentBlock - 10000n;
    
    const logs = await publicClient.getLogs({
      address: CONTRACT_ADDRESS as `0x${string}`,
      event: {
        type: 'event',
        name: 'GameCreated',
        inputs: [
          { type: 'uint256', indexed: true, name: 'gameId' },
          { type: 'address', indexed: true, name: 'player' }
        ]
      },
      args: {
        gameId: BigInt(gameId),
        player: playerAddress as `0x${string}`
      },
      fromBlock,
      toBlock: 'latest'
    });
    
    if (logs.length > 0) {
      const txHash = logs[0].transactionHash;
      console.log(`✅ Hash encontrado para game ${gameId}: ${txHash}`);
      return txHash;
    }
    
    console.log(`⚠️ No se encontró hash para game ${gameId}`);
    return null;
  } catch (error) {
    console.error(`❌ Error buscando hash para game ${gameId}:`, error);
    return null;
  }
}

// Función SIMPLIFICADA para establecer resultado - usa sendTransaction directamente
async function setGameResult(gameId: number, won: boolean) {
  try {
    
    // Verificar balance
    const balance = await publicClient.getBalance({
      address: account.address,
    });

    if (balance === 0n) {
      throw new Error('❌ Balance insuficiente para gas');
    }

    // Encodificar los datos de la función
    const data = encodeFunctionData({
      abi: CONTRACT_ABI,
      functionName: 'setResult',
      args: [BigInt(gameId), won],
    });

    // Enviar transacción directamente
    const hash = await walletClient.sendTransaction({
      to: CONTRACT_ADDRESS as `0x${string}`,
      data,
    });

    return { hash };
    
  } catch (error: any) {
    
    if (error.message?.includes('insufficient funds')) {
      throw new Error('Fondos insuficientes para gas');
    }
    
    if (error.message?.includes('Unsupported method')) {
      throw new Error('Configuración de RPC incorrecta');
    }
    
    throw error;
  }
}

// El tipo BetGame y las funciones de DB están importadas desde ~/lib/db

/**
 * POST /api/games/bet - Registra un nuevo juego
 */
export async function POST(request: NextRequest) {
  try {
    console.log('🔔 POST /api/games/bet - Game registration');
    const body = await request.json();
    const { gameId, playerAddress, contractHash, mode, status } = body;

    console.log('📋 Body:', { gameId, playerAddress, contractHash, mode, status });

    if (!gameId || !playerAddress) {
      return NextResponse.json(
        { error: 'Missing required fields: gameId, playerAddress' },
        { status: 400 }
      );
    }

    let finalHash = contractHash;

    // Si no hay hash o es un placeholder, buscar en el blockchain
    if (!contractHash || contractHash === 'pending-hash-lookup' || contractHash === 'existing-game-no-hash') {
      console.log(`🔍 Hash faltante o placeholder detectado, buscando en blockchain...`);
      const foundHash = await findGameCreationHash(gameId, playerAddress);
      
      if (foundHash) {
        finalHash = foundHash;
        console.log(`✅ Hash encontrado en blockchain: ${finalHash}`);
      } else {
        // Si no se encuentra, usar un hash generado basado en gameId y timestamp
        finalHash = `0x${gameId.toString(16).padStart(8, '0')}${Date.now().toString(16).padStart(56, '0')}`;
        console.log(`⚠️ Hash no encontrado, usando hash generado: ${finalHash}`);
      }
    }

    // Guardar en la base de datos
    createBetGame({
      gameId,
      playerAddress,
      contractHash: finalHash,
      mode: mode || 'bet',
      status: status || 'active',
      createdAt: Date.now()
    });

    console.log(`✅ Game registered in database: ID ${gameId} with hash ${finalHash}`);

    return NextResponse.json({
      success: true,
      message: 'Game registered',
      gameId,
      contractHash: finalHash
    });

  } catch (error) {
    console.error('❌ Error registering game:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/games/bet - Obtiene información de un juego
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const gameId = searchParams.get('gameId');

    console.log(`🔍 GET /api/games/bet - Request for gameId: ${gameId}`);

    if (!gameId) {
      return NextResponse.json(
        { error: 'gameId parameter is required' },
        { status: 400 }
      );
    }

    const game = getBetGame(parseInt(gameId));
    
    if (!game) {
      console.log(`❌ Game ${gameId} not found in database`);
      return NextResponse.json(
        { error: 'Game not found' },
        { status: 404 }
      );
    }

    console.log(`✅ Game ${gameId} found in database:`, game);
    return NextResponse.json({
      success: true,
      game
    });

  } catch (error) {
    console.error('❌ Error getting game:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/games/bet - Actualiza el estado de un juego
 */
export async function PUT(request: NextRequest) {
  try {
    console.log('🔔 PUT /api/games/bet - Update request');
    const body = await request.json();
    const { gameId, score, result, playerAddress, contractHash } = body;

    console.log('📋 Body:', { gameId, score, result, playerAddress, contractHash });

    if (!gameId) {
      return NextResponse.json(
        { error: 'gameId is required' },
        { status: 400 }
      );
    }

    console.log(`🔍 Looking for game: ${gameId}`);
    let game = getBetGame(parseInt(gameId));
    
    if (!game) {
      console.log(`⚠️ Game not found in database, creating: ${gameId}`);
      
      // Crear el juego si no existe
      createBetGame({
        gameId: parseInt(gameId),
        playerAddress: playerAddress || 'unknown',
        contractHash: contractHash || 'auto-created',
        mode: 'bet',
        status: 'active',
        createdAt: Date.now()
      });
      
      game = getBetGame(parseInt(gameId))!;
      console.log(`✅ Game created in database:`, game);
    } else {
      console.log('✅ Game found in database:', game);
    }

    // Determinar resultado automáticamente si no se proporciona
    let finalResult = result;
    if (score !== undefined && !result) {
      finalResult = score >= WIN_THRESHOLD ? 'won' : 'lost';
      console.log(`🎯 Auto result: score ${score} = ${finalResult} (threshold: ${WIN_THRESHOLD})`);
    }

    // Actualizar el juego en la base de datos
    updateBetGame(parseInt(gameId), {
      ...(score !== undefined && { score }),
      ...(finalResult && { result: finalResult as 'won' | 'lost' }),
      status: finalResult === 'won' || finalResult === 'lost' ? 'completed' : game.status
    });

    console.log(`✅ Game updated in database: ${gameId}`);

    // Actualizar contrato si hay resultado final
    if (finalResult === 'won' || finalResult === 'lost') {
      if (game.playerAddress && game.playerAddress !== 'unknown') {
        console.log(`🔔 Actualizando contrato: Game ${gameId} ${finalResult}`);
        
        const won = finalResult === 'won';
        
        // Ejecutar en background para no bloquear la respuesta
        setGameResult(parseInt(gameId), won)
          .then((result) => {
            console.log(`✅ Contrato actualizado: ${result.hash}`);
          })
          .catch((error) => {
            console.error(`❌ Error actualizando contrato ${gameId}:`, error.message);
          });
      } else {
      }
    }

    // Obtener el juego actualizado para la respuesta
    const updatedGame = getBetGame(parseInt(gameId));
    
    return NextResponse.json({
      success: true,
      message: 'Game updated successfully',
      game: updatedGame
    });

  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/games/bet - Limpiar juego activo de un jugador
 */
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { playerAddress } = body;

    if (!playerAddress) {
      return NextResponse.json(
        { error: 'Player address is required' },
        { status: 400 }
      );
    }

    // Buscar y eliminar el juego activo del jugador
    let gameRemoved = false;
    for (const [gameId, game] of betGames.entries()) {
      if (game.playerAddress === playerAddress) {
        betGames.delete(gameId);
        gameRemoved = true;
        break;
      }
    }

    return NextResponse.json({
      success: true,
      message: gameRemoved ? 'Active game cleared' : 'No active game found',
      gameRemoved
    });

  } catch (error) {
    console.error('Error clearing active game:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

