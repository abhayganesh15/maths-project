import React from 'react';
import {Pause, Play, Square, Volume2} from 'lucide-react';

interface PlaybackBarProps {
  activeTrack: 'original' | 'reconstructed' | null;
  isPlaying: boolean;
  currentTime: number;
  totalDuration: number;
  harmonicsUsed: number;
  onPlayOriginal: () => void;
  onPlayReconstructed: () => void;
  onPauseOrResume: () => void;
  onStop: () => void;
}

export const PlaybackBar: React.FC<PlaybackBarProps> = ({
  activeTrack,
  isPlaying,
  currentTime,
  totalDuration,
  harmonicsUsed,
  onPlayOriginal,
  onPlayReconstructed,
  onPauseOrResume,
  onStop,
}) => {
  const pct = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <div className="bg-[#0D121B] border-t border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Volume2 className="w-4 h-4 text-cyan-400 shrink-0" />
        <span className="text-xs font-medium text-slate-200 whitespace-nowrap">Audio Playback</span>
        <span className="text-xs text-slate-500">·</span>
        <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
          {activeTrack === 'original'
            ? 'Original Signal'
            : activeTrack === 'reconstructed'
              ? `Reconstructed (${harmonicsUsed}H)`
              : 'Idle'}
        </span>
      </div>

      <div className="flex items-center gap-3 flex-1 max-w-md min-w-[180px]">
        <span className="text-xs font-mono tabular-nums text-slate-400 w-12 text-right">
          {currentTime.toFixed(2)}s
        </span>
        <div className="flex-1 h-1.5 bg-slate-800 rounded overflow-hidden">
          <div
            className={`h-full transition-all duration-75 ${
              activeTrack === 'reconstructed' ? 'bg-amber-400' : 'bg-cyan-400'
            }`}
            style={{width: `${pct}%`}}
          />
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 w-12">
          {totalDuration.toFixed(2)}s
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onPlayOriginal}
          className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTrack === 'original' && isPlaying
              ? 'bg-cyan-500 border-cyan-500 text-slate-950'
              : 'bg-[#07090E] border-slate-700 text-slate-200 hover:border-cyan-500/60'
          }`}
        >
          <Play className="w-3 h-3" />
          Original
        </button>

        <button
          type="button"
          onClick={onPlayReconstructed}
          className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTrack === 'reconstructed' && isPlaying
              ? 'bg-amber-400 border-amber-400 text-slate-950'
              : 'bg-[#07090E] border-slate-700 text-slate-200 hover:border-amber-400/60'
          }`}
        >
          <Play className="w-3 h-3" />
          Reconstructed
        </button>

        <button
          type="button"
          disabled={!activeTrack}
          onClick={onPauseOrResume}
          className="p-1.5 text-slate-200 bg-[#07090E] border border-slate-700 rounded hover:border-slate-500 disabled:opacity-35"
          title={isPlaying ? 'Pause' : 'Resume'}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          disabled={!activeTrack && currentTime === 0}
          onClick={onStop}
          className="p-1.5 text-slate-200 bg-[#07090E] border border-slate-700 rounded hover:border-rose-500/60 hover:text-rose-300 disabled:opacity-35"
          title="Stop"
        >
          <Square className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
