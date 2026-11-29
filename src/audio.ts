export type AudioApi = {
  beep: (freq: number, t?: number, type?: OscillatorType, vol?: number, glideTo?: number) => void;
  resume: () => void;
};

export function createAudio(): AudioApi {
  let context: AudioContext | null = null;

  const getContext = () => {
    if (!context) {
      const AudioCtor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
    }
    return context;
  };

  const resume = () => {
    const audio = getContext();
    if (audio && audio.state === 'suspended') void audio.resume();
  };

  const beep = (freq: number, t = 0.09, type: OscillatorType = 'square', vol = 0.17, glideTo?: number) => {
    const audio = getContext();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = freq;
    if (glideTo) oscillator.frequency.exponentialRampToValueAtTime(glideTo, audio.currentTime + t);
    gain.gain.value = vol;
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + t);
  };

  return { beep, resume };
}
