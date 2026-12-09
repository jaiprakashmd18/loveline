export type ToneKind = "call" | "message";
export function toneKey(user: string, kind: ToneKind, peer?: string) {
  return ["loveline-tone", user, peer || "default", kind].join(":");
}

export function chosenTone(user: string, kind: ToneKind, peer?: string) {
  return localStorage.getItem(toneKey(user, kind, peer)) || localStorage.getItem(toneKey(user, kind)) || (kind === "call" ? "classic" : "silent");
}

export function playTone(ctx: AudioContext, value: string, repeat: boolean) {
  let stopped = false;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  const nodes = new Set<AudioScheduledSourceNode>();
  function track(node: AudioScheduledSourceNode) {
    nodes.add(node);
    node.connect(gain);
    node.onended = () => { nodes.delete(node); node.disconnect(); };
  }
  async function start() {
    if (value === "silent") return;
    if (value.startsWith("data:audio/")) {
      const bytes = Uint8Array.from(atob(value.split(",")[1]!), c => c.charCodeAt(0));
      const buffer = await ctx.decodeAudioData(bytes.buffer);
      if (stopped) return;
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.loop = repeat;
      gain.gain.value = 0.5;
      track(node);
      node.start();
      return;
    }
    function chime() {
      if (stopped || document.hidden || ctx.state !== "running") return;
      const now = ctx.currentTime;
      for (const [index, hz] of (value === "bell" ? [660, 880] : [440, 480]).entries()) {
        const node = ctx.createOscillator();
        node.frequency.value = hz;
        const t = now + index * 0.3;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.1, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        track(node);
        node.start(t);
        node.stop(t + 0.27);
      }
    }
    chime();
    if (repeat) timer = window.setInterval(chime, 2400);
  }
  let timer: number | undefined;
  void start().catch(() => gain.disconnect());
  return () => {
    stopped = true;
    window.clearInterval(timer);
    nodes.forEach(node => node.stop());
    gain.disconnect();
  };
}
