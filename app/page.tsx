'use client';

import { useState } from 'react';

export default function Home() {
  const [url, setUrl] = useState('');
  const [transcript, setTranscript] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const extractVideoId = (input: string) => {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = input.match(regExp);
    return (match && match[7].length === 11) ? match[7] : input;
  };

  const fetchTranscript = async () => {
    if (!url) return;
    setLoading(true);
    setError('');
    setTranscript([]);

    const videoId = extractVideoId(url);

    try {
      const response = await fetch(`/api/transcript?videoId=${videoId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch transcript');
      }

      setTranscript(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 font-sans selection:bg-indigo-500/30">
      <div className="max-w-4xl mx-auto px-6 py-20">
        <header className="mb-16 text-center space-y-4">
          <h1 className="text-5xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent italic">
            YT-TRANSCRIPT
          </h1>
          <p className="text-slate-400 text-lg max-w-xl mx-auto">
            Extract transcripts from any YouTube video instantly without browser restrictions.
          </p>
        </header>

        <main className="space-y-8">
          <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-2 flex items-center shadow-2xl focus-within:ring-2 focus-within:ring-indigo-500/50 transition-all">
            <input
              type="text"
              placeholder="Paste YouTube URL or Video ID..."
              className="bg-transparent border-none focus:ring-0 flex-1 px-6 py-4 text-lg outline-none placeholder:text-slate-600"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchTranscript()}
            />
            <button
              onClick={fetchTranscript}
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-8 py-4 rounded-2xl font-bold transition-all transform active:scale-95 shadow-lg shadow-indigo-500/20"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Fetching...</span>
                </div>
              ) : (
                'Extract'
              )}
            </button>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-6 rounded-2xl animate-shake">
              <p className="flex items-center gap-2 font-medium">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                {error}
              </p>
            </div>
          )}

          {transcript.length > 0 && (
            <div className="bg-slate-900/40 border border-slate-800 rounded-3xl overflow-hidden backdrop-blur-sm animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="px-8 py-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/60">
                <h2 className="text-xl font-bold text-slate-200 uppercase tracking-wider text-sm">Full Transcript</h2>
                <button
                  onClick={() => {
                    const fullText = transcript.map(t => t.text).join(' ');
                    navigator.clipboard.writeText(fullText);
                  }}
                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 uppercase bg-indigo-500/10 px-3 py-1.5 rounded-lg border border-indigo-500/20 transition-all"
                >
                  Copy All
                </button>
              </div>
              <div className="p-8 max-h-[60vh] overflow-y-auto space-y-6 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
                <p className="text-slate-300 leading-relaxed text-lg whitespace-pre-wrap">
                  {transcript.map((item, i) => (
                    <span key={i} className="hover:text-white transition-colors cursor-default">
                      {item.text}{' '}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          )}
        </main>

        <footer className="mt-24 text-center">
          <p className="text-slate-600 text-sm font-medium">Built with Next.js & anti-bot bypass</p>
        </footer>
      </div>
    </div>
  );
}
