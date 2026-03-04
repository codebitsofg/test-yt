import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';

const execAsync = promisify(exec);

const YTDLP_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';
const YTDLP_DEST = '/tmp/yt-dlp';

async function getYtDlpPath() {
  // If not on Linux (e.g. local Mac/Windows development), assume yt-dlp is installed globally
  if (process.platform !== 'linux') {
    return 'yt-dlp';
  }

  // On Vercel (Linux), download the standalone binary dynamically on cold start
  if (!fs.existsSync(YTDLP_DEST)) {
    console.log('Downloading yt-dlp binary...');
    const response = await fetch(YTDLP_URL);
    if (!response.ok) {
        throw new Error(`Failed to download yt-dlp: ${response.statusText}`);
    }
    const buffer = await response.arrayBuffer();
    fs.writeFileSync(YTDLP_DEST, Buffer.from(buffer));
    fs.chmodSync(YTDLP_DEST, 0o777); // Make executable
    console.log('Downloaded yt-dlp to /tmp');
  }
  return YTDLP_DEST;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');

  if (!videoId) {
    return NextResponse.json(
      { error: 'videoId is required' },
      { status: 400 }
    );
  }

  try {
    // Escape videoId just in case to prevent injection
    const cleanVideoId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
    
    const ytDlpPath = await getYtDlpPath();
    const url = `https://www.youtube.com/watch?v=${cleanVideoId}`;

    // On Vercel, YouTube often blocks datacenter IPs, requiring authentication cookies.
    // The user must provide a base64 encoded cookies.txt in the YOUTUBE_COOKIES_BASE64 environment variable.
    let cookiesArg = '';
    const cookiesBase64 = process.env.YOUTUBE_COOKIES_BASE64;
    if (cookiesBase64) {
      const cookiesPath = '/tmp/youtube-cookies.txt';
      if (!fs.existsSync(cookiesPath)) {
         console.log('Writing cookies.txt to /tmp');
         fs.writeFileSync(cookiesPath, Buffer.from(cookiesBase64, 'base64').toString('utf-8'));
      }
      cookiesArg = `--cookies "${cookiesPath}"`;
      console.log('Using cookies authentication');
    }

    // Execute the right binary with explicit node runtime to solve YouTube's PoW JS challenge on Vercel
    // --skip-download skips video fetching (sometimes bypasses strict player blocks)
    let stdout;
    try {
       const result = await execAsync(`"${ytDlpPath}" ${cookiesArg} --dump-json --skip-download --js-runtimes node "${url}"`, { maxBuffer: 1024 * 1024 * 10 });
       stdout = result.stdout;
    } catch (cmdError: any) {
        if (cmdError.message.includes('Sign in to confirm')) {
            throw new Error('Vercel Datacenter IP is blocked by YouTube. You MUST set the YOUTUBE_COOKIES_BASE64 environment variable in your Vercel project settings with an exported cookies.txt file.');
        }
        throw cmdError;
    }
    const info = JSON.parse(stdout);

    // Look for subtitles or automatic captions, preferring English ('en')
    // info.subtitles usually contains manually uploaded subs
    // info.automatic_captions contains auto-generated subs
    const subs = info.subtitles?.en || info.automatic_captions?.en;
    
    if (!subs) {
        throw new Error('No English subtitles found for this video');
    }

    // Find the json3 format which contains timing data
    const json3Sub = subs.find((sub: any) => sub.ext === 'json3' || sub.ext === 'json');
    
    if (!json3Sub) {
        throw new Error('No JSON3 subtitle format found');
    }

    // Fetch the actual subtitle JSON from YouTube's timedtext API
    const transcriptRes = await fetch(json3Sub.url);
    const transcriptData = await transcriptRes.json();

    // Map YouTube's json3 format to a cleaner array of {text, offset, duration} objects
    const formattedTranscript = transcriptData.events
        ?.filter((e: any) => e.segs)
        ?.map((e: any) => ({
            text: e.segs.map((s: any) => s.utf8).join(''),
            offset: e.tStartMs || 0,
            duration: e.dDurationMs || 0,
        })) || [];

    return NextResponse.json(formattedTranscript);
  } catch (error: any) {
    console.error('Transcript fetch error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch transcript with yt-dlp' },
      { status: 500 }
    );
  }
}
