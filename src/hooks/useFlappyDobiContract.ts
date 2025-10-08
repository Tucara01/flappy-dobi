
import { useState, useCallback, useEffect, useRef } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import { parseUnits, createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
import { BET_AMOUNT } from '~/lib/constants';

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
  
  // 🔧 Ref para guardar el hash temporalmente hasta que tengamos el gameId
  const pendingHashRef = useRef<string | null>(null);

  // Crear cliente público para leer del contrato
  const publicClient = createPublicClient({
    chain: base,
    transport: http(process.env.NEXT_PUBLIC_BASE_RPC_URL || 'https://mainnet.base.org'),
  });

  // Hook para escribir al contrato
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  
  // Hook para esperar la confirmación de la transacción
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  // Hook para leer el juego activo del jugador
  const { data: activeGameId, refetch: refetchActiveGame } = useReadContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: CONTRACT_ABI,
    functionName: 'activeGameOf',
    args: address ? [address] : undefined,
  });

  // Guardar el hash cuando se confirme la transacción (aunque activeGameId sea 0)
  useEffect(() => {
    if (isConfirmed && hash && !pendingHashRef.current) {
      console.log(`💾 Guardando hash pendiente: ${hash}`);
      pendingHashRef.current = hash as string;
    }
  }, [isConfirmed, hash]);

  // Actualizar contractGameId y registrar cuando tengamos el gameId
  useEffect(() => {
    console.log(`🔍 useEffect triggered: isConfirmed=${isConfirmed}, activeGameId=${activeGameId}, address=${address}, hash=${hash}, pendingHash=${pendingHashRef.current}`);
    
    if (activeGameId && Number(activeGameId) > 0) {
      const gameId = Number(activeGameId);
      console.log(`🎮 Setting contractGameId to: ${gameId}`);
      setContractGameId(gameId);
      
      // Usar el hash actual O el hash guardado en pendingHashRef
      const txHash = (hash as string) || pendingHashRef.current;
      
      // Notificar al backend sobre el nuevo juego de bet mode
      if (address && txHash) {
        console.log(`📤 Registering game ${gameId} with backend using hash: ${txHash}`);
        
        // 💾 PERSISTIR HASH EN LOCALSTORAGE
        const gameHashKey = `flappy_game_${gameId}_hash_${address.toLowerCase()}`;
        localStorage.setItem(gameHashKey, txHash);
        console.log(`💾 Hash guardado en localStorage para game ${gameId}`);
        
        registerGameWithBackend(gameId, txHash);
        
        // Limpiar el hash pendiente después de usarlo
        pendingHashRef.current = null;
      } else {
        console.log(`❌ Cannot register game: address=${address}, hash=${txHash}`);
      }
    }
  }, [activeGameId, address, hash]);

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
      
      const response = await fetch('/api/games/bet', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(registrationPayload)
      });
      
      if (response.ok) {
        const responseData = await response.json();
        console.log('✅ Game registered with backend:', responseData);
      } else {
        console.error('❌ Failed to register game with backend:', response.status, response.statusText);
        const errorText = await response.text();
        console.error('❌ Error response:', errorText);
      }
    } catch (error) {
      console.error('❌ Error registering game with backend:', error);
    }
  };

  // Efecto para manejar juegos existentes (cuando se recarga la página o el usuario regresa)
  useEffect(() => {
    const handleExistingGame = async () => {
      if (activeGameId && !hash && !contractGameId && address) {
        const gameId = Number(activeGameId);
        console.log(`🔄 Detected existing game ${gameId} from previous session`);
        
        // 🔍 RECUPERAR HASH DESDE LOCALSTORAGE
        const gameHashKey = `flappy_game_${gameId}_hash_${address.toLowerCase()}`;
        const savedHash = localStorage.getItem(gameHashKey);
        
        if (savedHash) {
          console.log(`✅ Hash recuperado desde localStorage: ${savedHash}`);
          
          // Establecer el contractGameId
          setContractGameId(gameId);
          
          // Verificar si ya está registrado en el backend
          try {
            console.log(`🔍 Checking if game ${gameId} is already registered...`);
            const response = await fetch(`/api/games/bet?gameId=${gameId}`);
            
            if (response.ok) {
              const data = await response.json();
              if (data.success && data.game) {
                console.log(`✅ Game ${gameId} already registered in backend`);
                return;
              }
            }
            
            // Registrar con el hash recuperado
            console.log(`📤 Registering existing game ${gameId} with saved hash...`);
            await registerGameWithBackend(gameId, savedHash);
          } catch (error) {
            console.error(`❌ Error handling existing game ${gameId}:`, error);
          }
        } else {
          console.log(`⚠️ No saved hash found for game ${gameId} in localStorage`);
          
          // Establecer el contractGameId de todos modos
          setContractGameId(gameId);
          
          // Verificar si ya está registrado en el backend
          try {
            const response = await fetch(`/api/games/bet?gameId=${gameId}`);
            
            if (response.ok) {
              const data = await response.json();
              if (data.success && data.game) {
                console.log(`✅ Game ${gameId} already registered in backend with hash: ${data.game.contractHash}`);
                
                // Guardar el hash en localStorage para la próxima vez
                if (data.game.contractHash && data.game.contractHash !== 'existing-game-no-hash') {
                  localStorage.setItem(gameHashKey, data.game.contractHash);
                  console.log(`💾 Hash guardado en localStorage desde backend`);
                }
                return;
              }
            }
            
            // Si no hay hash guardado y no está en el backend, registrar con placeholder
            // Esto se resolverá cuando el backend busque el hash en el blockchain
            console.log(`📤 Registering existing game ${gameId} without hash (backend will search)...`);
            await registerGameWithBackend(gameId, 'pending-hash-lookup');
          } catch (error) {
            console.error(`❌ Error handling existing game ${gameId}:`, error);
          }
        }
      }
    };
    
    handleExistingGame();
  }, [activeGameId, hash, contractGameId, address, registerGameWithBackend]);

  // Función de fallback para registrar el juego si no se ha registrado
  const ensureGameRegistered = useCallback(async (gameId: number) => {
    if (!gameId || gameId <= 0) return;
    
    console.log(`🔍 ensureGameRegistered called for gameId: ${gameId}`);
    
    try {
      // Verificar si el juego ya está registrado en el backend
      console.log(`🔍 Checking if game ${gameId} is registered in backend...`);
      const response = await fetch(`/api/games/bet?gameId=${gameId}`);
      console.log(`🔍 GET /api/games/bet response status: ${response.status}`);
      
      if (response.ok) {
        const data = await response.json();
        console.log(`🔍 GET /api/games/bet response data:`, data);
        if (data.success && data.game) {
          console.log(`✅ Game ${gameId} already registered in backend`);
          return;
        }
      } else {
        console.log(`❌ Game ${gameId} not found in backend (status: ${response.status})`);
      }
      
      // Si no está registrado, registrarlo
      if (address && hash) {
        console.log(`🔧 Registering game ${gameId} with backend...`);
        await registerGameWithBackend(gameId, hash as string);
      } else {
        console.log(`❌ Cannot register game ${gameId}: missing address or hash`);
        console.log(`🔍 address: ${address}, hash: ${hash}`);
      }
    } catch (error) {
      console.error(`❌ Error in ensureGameRegistered for gameId ${gameId}:`, error);
    }
  }, [address, hash, registerGameWithBackend]);

  // Hook para leer el estado del juego
  const { data: gameData, refetch: refetchGameData } = useReadContract({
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

  // Usar el BET_AMOUNT configurado desde las variables de entorno
  const actualBetAmount = BigInt(BET_AMOUNT * 1e18); // BET_AMOUNT DOBI con 18 decimales
  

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
      }, 300); // 300ms de delay (mucho más rápido)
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

  // Crear juego (esto automáticamente transfiere DOBI)
  const createGame = useCallback(async () => {
    if (!address) {
      setError('No wallet connected');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = writeContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'createGame',
      });


      // Retornar el hash actual si existe, sino esperar a que se actualice
      if (hash) {
        return { hash, gameId: 0 }; // Temporal, se actualizará cuando se confirme
      }

      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [address, writeContract, hash]);

  // Limpiar hash de localStorage cuando el juego termina
  const cleanupGameHash = useCallback((gameId: number) => {
    if (address && gameId) {
      const gameHashKey = `flappy_game_${gameId}_hash_${address.toLowerCase()}`;
      localStorage.removeItem(gameHashKey);
      console.log(`🗑️ Hash limpiado para game ${gameId}`);
    }
  }, [address]);

  // Manejar confirmación de claimWinnings
  useEffect(() => {
    if (isConfirmed && hash && activeGameId) {
      console.log(`✅ Claim winnings transaction confirmed for game ${activeGameId}`);
      
      // Limpiar hash cuando se confirme el claim
      cleanupGameHash(Number(activeGameId));
      
      // Refetch game data para actualizar el estado
      setTimeout(() => {
        refetchGameData();
        refetchActiveGame();
      }, 2000); // 2 segundos de delay para asegurar que el contrato se actualice
    }
  }, [isConfirmed, hash, activeGameId, cleanupGameHash, refetchGameData, refetchActiveGame]);

  // Reclamar premio
  const claimWinnings = useCallback(async (gameId: number) => {
    if (!address) {
      setError('No wallet connected');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = writeContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'claimWinnings',
        args: [BigInt(gameId)],
      });

      // El hash se obtendrá cuando se confirme la transacción
      // No limpiar el hash aquí, esperar a que se confirme
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setIsLoading(false);
      return null;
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

  // Si el juego está en "Pending" en el smart contract pero no existe en el backend,
  // considerarlo como no activo para permitir crear un nuevo juego
  const [backendGameExists, setBackendGameExists] = useState<boolean | null>(null);
  
  useEffect(() => {
    if (hasActiveGame && activeGameId) {
      // Verificar si el juego existe en el backend
      fetch(`/api/games/check-status?gameId=${activeGameId}`)
        .then(response => response.json())
        .then(result => {
          setBackendGameExists(result.success && result.data && result.data.betGame);
        })
        .catch(() => {
          setBackendGameExists(false);
        });
    } else {
      setBackendGameExists(null);
    }
  }, [hasActiveGame, activeGameId]);

  // Solo considerar el juego activo si existe tanto en el smart contract como en el backend
  const isGameReallyActive = hasActiveGame && (backendGameExists === null || backendGameExists);

  // Verificar si tiene suficiente allowance
  const hasEnoughAllowance = userDobiAllowance && actualBetAmount ? userDobiAllowance >= actualBetAmount : false;
  

  return {
    // Funciones principales
    approveDobi,
    createGame,
    claimWinnings,
    setGameResult,
    ensureGameRegistered,
    cleanupGameHash, // Exportar función de limpieza
    refetchGameData, // Exportar función de refetch de datos del juego
    refetchActiveGame, // Exportar función de refetch del juego activo
    
    // Estado del juego
    hasActiveGame: isGameReallyActive,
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
    betAmount: BET_AMOUNT, // BET_AMOUNT DOBI desde variables de entorno
    
    // Información del usuario
    userDobiBalance: userDobiBalance ? Number(userDobiBalance) : 0,
    userDobiAllowance: userDobiAllowance ? Number(userDobiAllowance) : 0,
    hasEnoughAllowance,
  };
}
