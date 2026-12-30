import type { ReactionEvent } from '../../types/karaoke';

export function FloatingReactions({ reactions }: { reactions: ReactionEvent[] }) {
  return (
    <div className="pointer-events-none fixed bottom-28 right-6 z-30 h-[520px] w-40 overflow-hidden sm:right-10">
      {reactions.map((rx, idx) => {
        const offsetX = ((rx.id.charCodeAt(rx.id.length - 1) + idx * 17) % 85);
        return (
          <div
            key={rx.id}
            style={{ right: `${offsetX}px` }}
            className="animate-float-up absolute bottom-0 flex flex-col items-center"
          >
            <span className="text-5xl drop-shadow-[0_6px_16px_rgba(0,0,0,0.85)]">{rx.emoji}</span>
            {rx.senderName && (
              <span className="mt-1 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                {rx.senderName}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
