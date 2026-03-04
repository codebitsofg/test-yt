import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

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
    
    // Use yt-dlp to dump the JSON metadata for the video
    // This requires yt-dlp to be installed on the system where this Node app runs.
    const url = `https://www.youtube.com/watch?v=${cleanVideoId}`;
    const { stdout } = await execAsync(`yt-dlp --dump-json "${url}"`);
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
