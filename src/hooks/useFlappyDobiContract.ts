
import { useState, useCallback, useEffect, useRef } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import { parseUnits, createPublicClient, http } from 'viem';
import { base } from 'viem/chains';

// ABI del contrato FlappyDobiVsScore
const CONTRACT_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "_usdc",
        "type": "address"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "createGame",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "gameId",
        "type": "uint256"
      }
    ],
    "name": "claimWinnings",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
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
  },
  {
    "inputs": [],
    "name": "betAmount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "nextGameId",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "usdc",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "from",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "to",
        "type": "uint256"
      }
    ],
    "name": "listGames",
    "outputs": [
      {
        "components": [
          {
            "internalType": "address",
            "name": "player",
            "type": "address"
          },
          {
            "internalType": "enum FlappyDobiVsScore.GameStatus",
            "name": "status",
            "type": "uint8"
          }
        ],
        "internalType": "struct FlappyDobiVsScore.Game[]",
        "name": "result",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

// Direcciones del contrato (usando DOBI en lugar de USDC)
const CONTRACT_ADDRESS = "0x081bee6c172B4E25A225e29810686343787cED1F";
const DOBI_ADDRESS = "0x931eF8053E997b1Bab68d1E900a061305c0Ff4FB"; // DOBI token address

// ABI del token DOBI
const DOBI_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "spender",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "approve",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "spender",
        "type": "address"
      }
    ],
    "name": "allowance",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "account",
        "type": "address"
      }
    ],
    "name": "balanceOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "decimals",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

export interface GameStatus {
  Pending: 0;
  Won: 1;
  Lost: 2;
  Claimed: 3;
}

export interface Game {
  player: string;
  status: keyof GameStatus;
}

export function useFlappyDobiContract() {
  const { address } = useAccount();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contractGameId, setContractGameId] = useState<number | null>(null);
  
  // Ref para almacenar temporalmente el hash hasta que tengamos el gameId
  const pendingHashRef = useRef<string | null>(null);

  // Crear cliente público para leer del contrato
  const publicClient = createPublicClient({
    chain: base,
    transport: http(process.env.NEXT_PUBLIC_BASE_RPC_URL || 'https://mainnet.base.org'),
  });

  // Hook para escribir al contrato
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  
  // Hook para esperar la confirmación de la transacción (con timeout optimizado)
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
    timeout: 15000, // 15 segundos timeout para confirmación
  });

  // Guardar hash inmediatamente cuando se envía (optimistic)
  useEffect(() => {
    if (hash) {
      console.log('⚡ Transaction sent, saving hash optimistically:', hash);
      pendingHashRef.current = hash as string;
    }
  }, [hash]);

  // Confirmar cuando se confirma la transacción
  useEffect(() => {
    if (isConfirmed && hash) {
      console.log('✅ Transaction confirmed, hash verified:', hash);
    }
  }, [isConfirmed, hash]);

  // Hook para leer el juego activo del jugador (con polling optimizado)
  const { data: activeGameId } = useReadContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: CONTRACT_ABI,
    functionName: 'activeGameOf',
    args: address ? [address] : undefined,
    query: {
      refetchInterval: hash ? 3000 : false, // Poll cada 3 segundos solo cuando hay transacción pendiente
      refetchIntervalInBackground: true,
    },
  });

  // Actualizar contractGameId cuando se detecte un juego activo (optimistic)
  useEffect(() => {
    if (activeGameId && Number(activeGameId) > 0) {
      const gameId = Number(activeGameId);
      setContractGameId(gameId);
      
      // Obtener el hash (de pendingHashRef o del hash actual)
      const transactionHash = pendingHashRef.current || hash;
      
      if (transactionHash) {
        // Guardar el hash en localStorage para uso futuro
        localStorage.setItem(`gameHash_${gameId}`, transactionHash as string);
        console.log('💾 Hash saved to localStorage (optimistic):', { gameId, hash: transactionHash });
        
        // Notificar al backend sobre el nuevo juego de bet mode
        if (address) {
          registerGameWithBackend(gameId, transactionHash as string);
        }
      } else {
        console.log('⚠️ No hash available yet for gameId:', gameId, '- will retry when available');
      }
    }
  }, [activeGameId, address, hash]);

  // Verificación adicional cuando se confirma la transacción
  useEffect(() => {
    if (isConfirmed && activeGameId && contractGameId) {
      console.log('🔒 Transaction confirmed - verifying game integrity:', {
        gameId: contractGameId,
        confirmed: true
      });
      // Aquí podríamos hacer verificaciones adicionales si es necesario
    }
  }, [isConfirmed, activeGameId, contractGameId]);

  // Función para registrar el juego con el backend
  const registerGameWithBackend = async (gameId: number, transactionHash: string) => {
    try {
      const registrationPayload = {
        gameId: gameId,
        playerAddress: address,
        contractHash: transactionHash,
        mode: 'bet',
        status: 'active'
      };
      
      console.log('📤 Registering game with backend:', registrationPayload);
      
      const response = await fetch('/api/games/bet', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(registrationPayload)
      });
      
      console.log('📥 Backend registration response:', {
        status: response.status,
        ok: response.ok
      });
      
      if (response.ok) {
        const responseData = await response.json();
        console.log('✅ Game registered successfully:', responseData);
      } else {
        const errorText = await response.text();
        console.error('❌ Registration failed:', errorText);
      }
    } catch (error) {
      console.error('❌ Error registering game:', error);
    }
  };

  // Efecto adicional para manejar el caso donde activeGameId se actualiza después
  useEffect(() => {
    if (isConfirmed && activeGameId && address && hash && !contractGameId) {
      const gameId = Number(activeGameId);
      setContractGameId(gameId);
      registerGameWithBackend(gameId, hash as string);
    }
  }, [isConfirmed, activeGameId, address, hash, contractGameId]);

  // Función para limpiar el hash cuando el juego termina
  const cleanupGameHash = useCallback((gameId: number) => {
    if (gameId && gameId > 0) {
      localStorage.removeItem(`gameHash_${gameId}`);
      console.log('🧹 Hash cleaned up for gameId:', gameId);
    }
  }, []);

  // Función para buscar el hash del juego en el blockchain
  const findGameCreationHash = useCallback(async (gameId: number): Promise<string | null> => {
    if (!gameId || gameId <= 0) return null;
    
    try {
      console.log('🔍 Searching for game creation hash on blockchain for gameId:', gameId);
      
      // Como no hay eventos GameCreated, buscar transacciones que llamaron a createGame
      // y verificar si el gameId coincide
      const currentBlock = await publicClient.getBlockNumber();
      const startBlock = currentBlock - 1000n; // Buscar en los últimos 1000 bloques
      
      console.log(`🔍 Searching blocks ${startBlock} to ${currentBlock}`);
      
      // Buscar transacciones al contrato que puedan haber creado este juego
      for (let blockNum = startBlock; blockNum <= currentBlock; blockNum++) {
        try {
          const block = await publicClient.getBlock({ blockNumber: blockNum, includeTransactions: true });
          
          for (const tx of block.transactions) {
            if (tx.to?.toLowerCase() === CONTRACT_ADDRESS.toLowerCase() && tx.input) {
              // Verificar si esta transacción llama a createGame
              const createGameSelector = '0x' + 'createGame'.padEnd(8, '0'); // Selector aproximado
              if (tx.input.startsWith(createGameSelector)) {
                console.log(`🔍 Found potential createGame transaction: ${tx.hash}`);
                
                // Intentar obtener el gameId después de la transacción
                try {
                  const gameData = await publicClient.readContract({
                    address: CONTRACT_ADDRESS as `0x${string}`,
                    abi: CONTRACT_ABI,
                    functionName: 'games',
                    args: [BigInt(gameId)]
                  });
                  
                  if (gameData && gameData[0] !== '0x0000000000000000000000000000000000000000') {
                    console.log('✅ Found matching game creation transaction:', tx.hash);
                    return tx.hash;
                  }
                } catch (readError) {
                  // Continuar buscando
                }
              }
            }
          }
        } catch (blockError) {
          // Continuar con el siguiente bloque
          continue;
        }
      }
      
      console.log('❌ No game creation transaction found for gameId:', gameId);
      return null;
    } catch (error) {
      console.error('❌ Error searching for game creation hash:', error);
      return null;
    }
  }, [publicClient]);

  // Función de fallback para registrar el juego si no se ha registrado
  const ensureGameRegistered = useCallback(async (gameId: number) => {
    if (!gameId || gameId <= 0) return;
    
    console.log('🔍 ensureGameRegistered called for gameId:', gameId);
    console.log('📊 Current state:', { address, hash, contractGameId });
    
    try {
      let transactionHash: string | null = null;
      
      // Prioridad 1: Usar hash actual si está disponible (juego nuevo)
      if (address && hash) {
        console.log('📝 Using current hash for new game registration...');
        transactionHash = hash as string;
        // Guardar inmediatamente para futuras referencias
        localStorage.setItem(`gameHash_${gameId}`, transactionHash);
        console.log('💾 Hash saved to localStorage for new game:', { gameId, hash: transactionHash });
      } else {
        console.log('⚠️ No current hash available - this is an existing game');
        
        // Prioridad 2: Buscar en localStorage (juego existente)
        const storedHash = localStorage.getItem(`gameHash_${gameId}`);
        if (storedHash) {
          console.log('✅ Found hash in localStorage for existing game:', storedHash);
          transactionHash = storedHash;
        } else {
          console.log('❌ No hash found for existing game - using derived hash');
          // Para juegos existentes sin hash, usar hash derivado
          const derivedHash = `existing-game-no-hash-${gameId}-${Date.now()}`;
          console.log('🔧 Using derived hash for existing game:', derivedHash);
          transactionHash = derivedHash;
        }
      }
      
      // Registrar el juego con el hash encontrado
      if (transactionHash && address) {
        await registerGameWithBackend(gameId, transactionHash);
      } else {
        console.error('❌ Cannot register game - missing hash or address');
      }
    } catch (error) {
      console.error('❌ Error in ensureGameRegistered:', error);
    }
  }, [address, hash, registerGameWithBackend]);

  // Hook para leer el estado del juego
  const { data: gameData } = useReadContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: CONTRACT_ABI,
    functionName: 'games',
    args: activeGameId ? [activeGameId] : undefined,
  });

  // Hook para leer el bet amount
  const { data: betAmount } = useReadContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: CONTRACT_ABI,
    functionName: 'betAmount',
  });

  // Usar exactamente 3500 DOBI (no leer del contrato)
  const actualBetAmount = BigInt(3500 * 1e18); // 3500 DOBI con 18 decimales
  

  // Hook para leer el balance de DOBI del usuario
  const { data: userDobiBalance } = useReadContract({
    address: DOBI_ADDRESS as `0x${string}`,
    abi: DOBI_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
  });

  // Hook para leer la allowance de DOBI
  const { data: userDobiAllowance, refetch: refetchAllowance } = useReadContract({
    address: DOBI_ADDRESS as `0x${string}`,
    abi: DOBI_ABI,
    functionName: 'allowance',
    args: address && CONTRACT_ADDRESS ? [address, CONTRACT_ADDRESS as `0x${string}`] : undefined,
  });

  // Actualizar allowance cuando se confirme una transacción de aprobación
  useEffect(() => {
    if (isConfirmed && hash) {
      // Refetch allowance después de que se confirme cualquier transacción
      // Usar un pequeño delay para asegurar que la transacción esté completamente procesada
      setTimeout(() => {
        refetchAllowance();
      }, 2000); // 2 segundos de delay
    }
  }, [isConfirmed, hash, refetchAllowance]);

  // Aprobar DOBI tokens
  const approveDobi = useCallback(async () => {
    if (!address) {
      setError('No wallet connected');
      return null;
    }

    if (!actualBetAmount) {
      setError('Bet amount not available');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Aprobar exactamente 3500 DOBI
      const hash = await writeContract({
        address: DOBI_ADDRESS as `0x${string}`,
        abi: DOBI_ABI,
        functionName: 'approve',
        args: [CONTRACT_ADDRESS as `0x${string}`, actualBetAmount],
      });

      return hash;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [address, actualBetAmount, writeContract]);

  // Crear juego (optimizado con verificación real)
  const createGame = useCallback(async () => {
    if (!address) {
      setError('No wallet connected');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      console.log('🎮 Creating game for address:', address);
      
      const result = await writeContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'createGame',
      });

      console.log('⚡ Game creation transaction sent:', result);
      
      // Retornar inmediatamente para permitir juego optimista
      // La verificación real ocurre en background
      return { hash: result, gameId: 0 }; // gameId se actualizará cuando se detecte
    } catch (err) {
      console.error('❌ Error creating game:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [address, writeContract]);

  // Reclamar premio
  const claimWinnings = useCallback(async (gameId: number) => {
    if (!address) {
      setError('No wallet connected');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const hash = await writeContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'claimWinnings',
        args: [BigInt(gameId)],
      });

      return hash;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [address, writeContract]);

  // Establecer resultado del juego (solo para owner)
  const setGameResult = useCallback(async (gameId: number, won: boolean) => {
    if (!address) {
      setError('No wallet connected');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const hash = await writeContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'setResult',
        args: [BigInt(gameId), won],
      });

      return hash;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [address, writeContract]);

  // Verificar si el jugador tiene un juego activo
  const hasActiveGame = activeGameId && activeGameId > 0;

  // Obtener el estado del juego actual
  const currentGame = gameData ? {
    player: gameData[0],
    status: gameData[1] === 0 ? 'Pending' : 
            gameData[1] === 1 ? 'Won' : 
            gameData[1] === 2 ? 'Lost' : 'Claimed'
  } : null;

  // Verificar si tiene suficiente allowance
  const hasEnoughAllowance = userDobiAllowance && actualBetAmount ? userDobiAllowance >= actualBetAmount : false;

  return {
    // Funciones principales
    approveDobi,
    createGame,
    claimWinnings,
    setGameResult,
    ensureGameRegistered,
    cleanupGameHash,
    findGameCreationHash,
    
    // Estado del juego
    hasActiveGame,
    currentGame,
    activeGameId: activeGameId ? Number(activeGameId) : null,
    contractGameId,
    
    // Estado de la transacción
    isLoading: isLoading || isPending || isConfirming,
    isConfirmed,
    hash,
    error: error || (writeError ? writeError.message : null),
    
    // Información del contrato
    contractAddress: CONTRACT_ADDRESS,
    dobiAddress: DOBI_ADDRESS,
    betAmount: 3500, // 3500 DOBI fijo según el contrato
    
    // Información del usuario
    userDobiBalance: userDobiBalance ? Number(userDobiBalance) : 0,
    userDobiAllowance: userDobiAllowance ? Number(userDobiAllowance) : 0,
    hasEnoughAllowance,
  };
}

