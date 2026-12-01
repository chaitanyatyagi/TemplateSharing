// Branded fallback shown on template/blog cards when the cover image is missing
// or fails to load, so broken images never look off. Edit freely — colours, text,
// or swap the whole block for an <img src={yourAsset}> if you prefer a picture.
const CardPlaceholder = ({ label = "SmartTemp" }) => (
  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[repeating-linear-gradient(135deg,#EEF1F7_0_9px,#E6EAF2_9px_18px)]">
    <span className="font-display font-bold text-ink text-[clamp(20px,5vw,26px)] tracking-[-.045em] leading-none select-none">
      smarttemp<span className="text-terracotta">.</span>
    </span>
    <span className="font-mono text-[10px] tracking-[.16em] uppercase text-muted2">{label}</span>
  </div>
);

export default CardPlaceholder;
