#!/usr/bin/env python3
"""Create the original Zen loop and home-screen icon.

The ambient file is synthesized for this app. It is not a recording of anyone
else's music. A quiet drone and a few decaying bell tones are crossfaded so
the file loops without a click. Replace public/audio/ambient-loop.wav only
with a loop you have the right to use.
"""

import math
import struct
import wave
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def tone_bank(freqs: tuple[tuple[float, float], ...], t: float) -> float:
    sample = 0.0
    for freq, weight in freqs:
        sample += weight * math.sin(2 * math.pi * freq * t)
    return sample


def bowl(t: float, start: float, partials: tuple[tuple[float, float], ...], decay: float, amp: float, delay: float = 0.0) -> float:
    elapsed = t - start - delay
    if elapsed <= 0:
        return 0.0
    attack = 1.0 if elapsed >= 0.045 else elapsed / 0.045
    envelope = attack * math.exp(-elapsed / decay)
    if envelope < 0.0005:
        return 0.0
    return tone_bank(partials, elapsed) * envelope * amp


def loop_join(samples: list[float], fade: int) -> list[float]:
    """Blend the tail onto the head so the last sample steps cleanly into the first."""
    count = len(samples) - fade
    joined = samples[:count]
    for i in range(fade):
        weight = i / fade
        joined[i] = samples[count + i] * (1 - weight) + samples[i] * weight
    return joined


def write_ambient(path: Path) -> None:
    """Sparse Zen bed: a soft drone and three original bell tones.

    The bells are synthesized sines with a slow decay, not a copied recording.
    An overlap crossfade closes the loop.
    """
    sample_rate = 22050
    seconds = 18
    count = sample_rate * seconds
    fade = int(0.45 * sample_rate)
    strikes = (
        (1.4, ((174.0, 0.55), (348.0, 0.22), (522.0, 0.08)), 4.4, 0.2),
        (8.2, ((220.0, 0.5), (440.0, 0.16), (330.0, 0.12)), 3.8, 0.15),
        (13.4, ((261.0, 0.42), (392.0, 0.14)), 2.6, 0.09),
    )
    left: list[float] = []
    right: list[float] = []
    total = count + fade
    for i in range(total):
        t = i / sample_rate
        sway = 0.94 + 0.06 * math.sin(2 * math.pi * t / 9)
        drone = tone_bank(((110.0, 0.045), (165.0, 0.02), (220.0, 0.01)), t) * sway
        bell_left = 0.0
        bell_right = 0.0
        for start, partials, decay, amp in strikes:
            bell_left += bowl(t, start, partials, decay, amp)
            bell_right += bowl(t, start, partials, decay, amp * 0.92, 0.014)
        left.append(drone + bell_left)
        right.append(drone * 0.96 + bell_right)
    left = loop_join(left, fade)
    right = loop_join(right, fade)
    peak = max(max(abs(sample) for sample in left), max(abs(sample) for sample in right))
    if peak <= 0:
        raise SystemExit('ambient loop was silent')
    scale = 0.3 / peak
    frames = bytearray()
    for sample_left, sample_right in zip(left, right):
        frames += struct.pack('<hh', quantize(sample_left * scale), quantize(sample_right * scale))
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), 'w') as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(sample_rate)
        handle.writeframes(frames)


def quantize(sample: float) -> int:
    return max(-32767, min(32767, int(sample * 32767)))


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_icon(path: Path, size: int = 180) -> None:
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            nx = (x + 0.5) / size - 0.5
            ny = (y + 0.5) / size - 0.5
            dist = math.hypot(nx, ny)
            if 0.30 < dist < 0.34:
                color = (57, 240, 224)
            elif abs(nx) < 0.012 and -0.22 < ny < 0.22:
                color = (233, 251, 255)
            elif -0.02 < ny < 0.02 and 0.0 < nx < 0.12:
                color = (255, 62, 200)
            else:
                color = (5, 7, 12)
            raw.extend(color)
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def main() -> None:
    write_ambient(ROOT / 'public' / 'audio' / 'ambient-loop.wav')
    write_icon(ROOT / 'public' / 'icons' / 'apple-touch-icon.png')
    print('Wrote original Zen loop and icon.')


if __name__ == '__main__':
    main()
