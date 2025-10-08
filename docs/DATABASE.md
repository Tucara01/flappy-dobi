# Database Documentation

## Overview

This project uses **JSON files** as the database solution for storing bet game data.

## Why JSON Files?

- ✅ **Simple**: No dependencies, no compilation issues
- ✅ **Persistent**: Data stored in JSON files on disk
- ✅ **Fast**: Excellent performance for small to medium datasets
- ✅ **Readable**: Human-readable format for debugging
- ✅ **Zero configuration**: Works out of the box with Next.js
- ✅ **No native modules**: Avoids compilation issues in deployment

## Database Schema

### Table: `bet_games`

| Column | Type | Description |
|--------|------|-------------|
| `gameId` | INTEGER PRIMARY KEY | Unique game identifier from smart contract |
| `playerAddress` | TEXT NOT NULL | Player's wallet address |
| `contractHash` | TEXT NOT NULL | Transaction hash from game creation |
| `mode` | TEXT NOT NULL | Game mode (usually 'bet') |
| `status` | TEXT NOT NULL | Current status: 'active', 'completed', etc. |
| `createdAt` | INTEGER NOT NULL | Unix timestamp of game creation |
| `score` | INTEGER | Player's final score (nullable) |
| `result` | TEXT | Game result: 'won' or 'lost' (nullable) |

## Database Location

The database files are stored in the `data` directory:
```
flappy-dobi/
├── data/
│   └── bet-games.json    ← Database file
└── src/
    └── lib/
        └── db.ts         ← Database module
```

**Note**: The `data` directory is automatically created on first run and is excluded from Git (see `.gitignore`).

## API Functions

The database module (`src/lib/db.ts`) provides the following functions:

### `getDatabaseStats()`
Returns statistics about the database:
```typescript
const stats = getDatabaseStats();
// Returns: { totalGames, activeGames, completedGames, wonGames, lostGames }
```

### `createBetGame(game: Omit<BetGame, 'score' | 'result'>): void`
Creates a new bet game in the database.

```typescript
createBetGame({
  gameId: 33,
  playerAddress: '0x123...',
  contractHash: '0xabc...',
  mode: 'bet',
  status: 'active',
  createdAt: Date.now()
});
```

### `getBetGame(gameId: number): BetGame | null`
Retrieves a game by its ID.

```typescript
const game = getBetGame(33);
if (game) {
  console.log(`Game ${game.gameId} - Status: ${game.status}`);
}
```

### `updateBetGame(gameId: number, updates: Partial<BetGame>): void`
Updates specific fields of a game.

```typescript
updateBetGame(33, {
  score: 45,
  result: 'won',
  status: 'completed'
});
```

### `getAllBetGames(): BetGame[]`
Returns all games, ordered by creation date (newest first).

```typescript
const allGames = getAllBetGames();
console.log(`Total games: ${allGames.length}`);
```

### `getPlayerBetGames(playerAddress: string): BetGame[]`
Returns all games for a specific player.

```typescript
const playerGames = getPlayerBetGames('0x123...');
```

### `deleteBetGame(gameId: number): void`
Deletes a game from the database.

```typescript
deleteBetGame(33);
```

### `closeDatabase(): void`
Closes the database connection. Usually not needed, but useful for cleanup in tests.

## Usage in API Routes

Example from `/api/games/bet/route.ts`:

```typescript
import { createBetGame, getBetGame, updateBetGame } from '~/lib/db';

// POST - Create a new game
export async function POST(request: NextRequest) {
  const { gameId, playerAddress, contractHash } = await request.json();
  
  createBetGame({
    gameId,
    playerAddress,
    contractHash,
    mode: 'bet',
    status: 'active',
    createdAt: Date.now()
  });
  
  return NextResponse.json({ success: true });
}

// GET - Retrieve a game
export async function GET(request: NextRequest) {
  const gameId = request.nextUrl.searchParams.get('gameId');
  const game = getBetGame(parseInt(gameId!));
  
  if (!game) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }
  
  return NextResponse.json({ success: true, game });
}

// PUT - Update a game
export async function PUT(request: NextRequest) {
  const { gameId, score, result } = await request.json();
  
  updateBetGame(gameId, { score, result, status: 'completed' });
  
  return NextResponse.json({ success: true });
}
```

## WAL Mode

The database uses Write-Ahead Logging (WAL) mode for better concurrency:

```typescript
db.pragma('journal_mode = WAL');
```

This creates additional files:
- `flappy-dobi.db-shm` (shared memory file)
- `flappy-dobi.db-wal` (write-ahead log)

These files are temporary and also excluded from Git.

## Migration to Production Database

When scaling to production, you can easily migrate to PostgreSQL or another database:

1. Create a new database module with the same interface
2. Implement the same functions (`createBetGame`, `getBetGame`, etc.)
3. Update the imports in your API routes
4. No changes needed to the API route logic!

Example migration path:
```
SQLite → PostgreSQL (with Prisma or pg)
SQLite → MySQL
SQLite → MongoDB (with schema adaptation)
```

## Backup and Restore

### Backup
Simply copy the database file:
```bash
cp flappy-dobi.db flappy-dobi.backup.db
```

### Restore
```bash
cp flappy-dobi.backup.db flappy-dobi.db
```

### Automated Backups
Consider setting up periodic backups in production:
```bash
# Cron job example (daily backup)
0 0 * * * cp /path/to/flappy-dobi.db /path/to/backups/flappy-dobi-$(date +\%Y\%m\%d).db
```

## Troubleshooting

### Database Locked Error
If you encounter "database is locked" errors:
- WAL mode helps prevent this
- Ensure you're not running multiple servers on the same database
- Check file permissions

### Database Corruption
If the database becomes corrupted:
1. Stop the server
2. Delete the database files (`*.db*`)
3. Restart the server (will create a fresh database)
4. Note: All data will be lost (use backups in production!)

## Performance Considerations

SQLite is suitable for:
- ✅ Development and testing
- ✅ Low to medium traffic applications
- ✅ Single-server deployments

Consider migrating to PostgreSQL/MySQL if:
- ❌ You need multi-server deployment
- ❌ You have high write concurrency (>1000 writes/sec)
- ❌ You need advanced features (replication, sharding, etc.)

## Security

- The database file contains sensitive information (player addresses, transaction hashes)
- Ensure proper file permissions in production
- Never commit the database file to Git (already in `.gitignore`)
- Consider encrypting the database file at rest for production deployments

