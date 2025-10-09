import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET(request: NextRequest) {
  try {
    // Read the farcaster.json file from the .well-known directory
    const filePath = path.join(process.cwd(), '.well-known', 'farcaster.json');
    const fileContents = fs.readFileSync(filePath, 'utf8');
    const farcasterConfig = JSON.parse(fileContents);

    return NextResponse.json(farcasterConfig, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('Error reading farcaster.json:', error);
    return NextResponse.json(
      { error: 'Farcaster configuration not found' },
      { status: 404 }
    );
  }
}
