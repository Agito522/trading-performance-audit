#!/usr/bin/env python3
"""Create the original Zen loop and home-screen icon.

The ambient file is synthesized for this app. It is not a recording of anyone
else's music, and it is not a drone. Sparse singing-bowl and temple-bell
tones are crossfaded so the file loops without a click. Replace
public/audio/ambient-loop.wav only with a loop you have the right to use.
"""

import math
import struct
import wave
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def metal_strike(t: float, start: float, fundamental: float, kind: str, amp: float, delay: float = 0.0) -> float:
    """One original bowl or temple bell. High partials die first, so the ring thins out."""
    elapsed = t - start - delay
    if elapsed <= 0:
        return 0.0
    if kind == 'bell':
        modes = (
            (1.0, 0.34, 4.4),
            (2.0, 0.3, 2.1),
            (2.97, 0.22, 1.2),
            (4.16, 0.12, 0.7),
            (5.58, 0.06, 0.35),
            (7.02, 0.03, 0.2),
        )
        tick = 0.42
    else:
        modes = (
            (1.0, 0.55, 4.8),
            (1.005, 0.16, 4.8),
            (2.02, 0.22, 2.4),
            (2.76, 0.16, 1.6),
            (4.07, 0.07, 0.85),
            (5.41, 0.03, 0.45),
        )
        tick = 0.18
    sample = 0.0
    for ratio, weight, decay in modes:
        envelope = math.exp(-elapsed / decay)
        if envelope < 0.00035:
            continue
        attack = min(1.0, elapsed / 0.015)
        sample += weight * attack * envelope * math.sin(2 * math.pi * fundamental * ratio * elapsed)
    tick_env = math.exp(-elapsed / 0.007)
    if tick_env > 0.002:
        click = math.sin(2 * math.pi * 2100 * elapsed) * math.sin(2 * math.pi * fundamental * 9 * elapsed)
        sample += tick * tick_env * click
    return sample * amp


def loop_join(samples: list[float], fade: int) -> list[float]:
    """Blend the tail onto the head so the last sample steps cleanly into the first."""
    count = len(samples) - fade
    joined = samples[:count]
    for i in range(fade):
        weight = i / fade
        joined[i] = samples[count + i] * (1 - weight) + samples[i] * weight
    return joined


def write_ambient(path: Path) -> None:
    """Sparse pentatonic bowls and one brighter temple bell. No steady drone.

    Notes are D3, G3, A3, C4, and F3. Each strike is synthesized here: a mallet
    tick, then inharmonic partials that decay from the top down. Silence sits
    between the rings. A short crossfade closes the loop.
    """
    sample_rate = 22050
    seconds = 36
    count = sample_rate * seconds
    fade = int(0.4 * sample_rate)
    # start, fundamental, kind, amplitude. A calm pentatonic order, not a copied tune.
    strikes = (
        (1.2, 146.832, 'bowl', 1.0),
        (10.4, 195.998, 'bowl', 0.74),
        (19.6, 220.0, 'bowl', 0.66),
        (28.2, 261.626, 'bell', 0.5),
    )
    left: list[float] = []
    right: list[float] = []
    total = count + fade
    for i in range(total):
        t = i / sample_rate
        bell_left = 0.0
        bell_right = 0.0
        for start, fundamental, kind, amp in strikes:
            bell_left += metal_strike(t, start, fundamental, kind, amp)
            bell_right += metal_strike(t, start, fundamental, kind, amp * 0.9, 0.016)
        left.append(bell_left)
        right.append(bell_right)
    left = loop_join(left, fade)
    right = loop_join(right, fade)
    peak = max(max(abs(sample) for sample in left), max(abs(sample) for sample in right))
    if peak <= 0:
        raise SystemExit('ambient loop was silent')
    scale = 0.42 / peak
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
