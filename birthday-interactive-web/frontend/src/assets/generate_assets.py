"""Sinh các tệp âm thanh (WAV) cho trang sinh nhật.

Chạy: python generate_assets.py
Không phụ thuộc thư viện ngoài, chỉ dùng thư viện chuẩn của Python.
"""

from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 22050
AUDIO_DIR = Path(__file__).resolve().parent / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)


def save_wav(name: str, samples: list[float]) -> None:
    path = AUDIO_DIR / name
    frames = bytearray()
    for value in samples:
        clipped = max(-1.0, min(1.0, value))
        frames += struct.pack("<h", int(clipped * 32767))
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SAMPLE_RATE)
        handle.writeframes(bytes(frames))
    print(f"  ✓ {path.relative_to(AUDIO_DIR.parent)}  ({path.stat().st_size / 1024:.0f} KB)")


def note_freq(name: str) -> float:
    names = {"C": -9, "D": -7, "E": -5, "F": -4, "G": -2, "A": 0, "B": 2}
    letter, rest = name[0], name[1:]
    octave = int(rest[-1])
    semitone = names[letter] + (1 if "#" in rest else 0)
    midi = 12 * (octave + 1) + semitone
    return 440.0 * 2 ** ((midi - 69) / 12)


def add_bell(buffer: list[float], start: float, freq: float, duration: float, gain: float) -> None:
    begin = int(start * SAMPLE_RATE)
    length = int(duration * SAMPLE_RATE)
    for index in range(length):
        if begin + index >= len(buffer):
            break
        t = index / SAMPLE_RATE
        attack = min(1.0, t / 0.012)
        decay = math.exp(-3.4 * t / duration)
        tone = (
            math.sin(2 * math.pi * freq * t)
            + 0.42 * math.sin(2 * math.pi * freq * 2 * t)
            + 0.18 * math.sin(2 * math.pi * freq * 3 * t)
            + 0.07 * math.sin(2 * math.pi * freq * 4.2 * t)
        )
        buffer[begin + index] += tone * attack * decay * gain


def birthday_song() -> list[float]:
    # Giai điệu "Happy Birthday" (đã thuộc phạm vi công cộng), nhịp 3/4 dịu dàng.
    beat = 0.62
    melody = [
        ("G4", 0.75), ("G4", 0.25), ("A4", 1.0), ("G4", 1.0),
        ("C5", 1.0), ("B4", 2.0),
        ("G4", 0.75), ("G4", 0.25), ("A4", 1.0), ("G4", 1.0),
        ("D5", 1.0), ("C5", 2.0),
        ("G4", 0.75), ("G4", 0.25), ("G5", 1.0), ("E5", 1.0),
        ("C5", 1.0), ("B4", 1.0), ("A4", 1.0),
        ("F5", 0.75), ("F5", 0.25), ("E5", 1.0), ("C5", 1.0),
        ("D5", 1.0), ("C5", 2.0),
    ]
    pad_chords = [
        ("C3", 4.0), ("G3", 4.0), ("A3", 4.0), ("F3", 4.0), ("C3", 4.0),
        ("C3", 4.0), ("G3", 4.0), ("F3", 4.0), ("G3", 4.0),
    ]

    total = sum(length for _, length in melody) * beat
    buffer = [0.0] * int((total + 2.4) * SAMPLE_RATE)

    # Pad hợp âm nền nhẹ nhàng, mỗi hợp âm 4 phách
    pad_start = 0.0
    for cab, _ in pad_chords:
        freq = note_freq(cab)
        begin = int(pad_start * SAMPLE_RATE)
        length = int(4 * beat * SAMPLE_RATE)
        for index in range(length):
            if begin + index >= len(buffer):
                break
            t = index / SAMPLE_RATE
            env = min(1.0, t / 0.8) * math.exp(-0.16 * t)
            swell = 0.85 + 0.15 * math.sin(2 * math.pi * 0.18 * t)
            value = (
                math.sin(2 * math.pi * freq * t)
                + 0.3 * math.sin(2 * math.pi * freq * 2 * t + 0.4)
                + 0.18 * math.sin(2 * math.pi * freq * 1.5 * t)
            )
            buffer[begin + index] += value * env * swell * 0.045
        pad_start += 4 * beat

    # Giai điệu chính (đàn chuông) + echo nhẹ
    cursor = 0.0
    for name, length in melody:
        freq = note_freq(name)
        duration = length * beat
        add_bell(buffer, cursor, freq, duration * 1.55, 0.16)
        add_bell(buffer, cursor + 0.11, freq, duration * 1.4, 0.05)
        cursor += duration

    # Fade-in / fade-out để loop mượt
    fade = int(0.6 * SAMPLE_RATE)
    for index in range(min(fade, len(buffer))):
        buffer[index] *= index / fade
        buffer[-index - 1] *= index / fade
    return buffer


def owl_hoot() -> list[float]:
    buffer = [0.0] * int(1.9 * SAMPLE_RATE)
    for offset, (f_start, f_end, length, gain) in enumerate(
        [(392, 318, 0.42, 0.5), (365, 300, 0.55, 0.36)]
    ):
        begin = int((0.18 + offset * 0.62) * SAMPLE_RATE)
        size = int(length * SAMPLE_RATE)
        for index in range(size):
            if begin + index >= len(buffer):
                break
            t = index / SAMPLE_RATE
            progress = index / size
            freq = f_start + (f_end - f_start) * progress
            vibrato = 1 + 0.012 * math.sin(2 * math.pi * 5.5 * t)
            env = min(1.0, t / 0.05) * math.exp(-2.6 * progress)
            value = (
                math.sin(2 * math.pi * freq * vibrato * t)
                + 0.28 * math.sin(2 * math.pi * freq * 2 * t)
            )
            buffer[begin + index] += value * env * gain * 0.5
    return buffer


def paper_swoosh() -> list[float]:
    random.seed(7)
    buffer = [0.0] * int(0.55 * SAMPLE_RATE)
    previous = 0.0
    for index in range(len(buffer)):
        t = index / SAMPLE_RATE
        noise = random.uniform(-1, 1)
        high = noise - previous * 0.72
        previous = noise
        env = math.sin(math.pi * min(1.0, t / 0.5)) ** 2
        buffer[index] = high * env * 0.22
    return buffer


def sparkle_chime() -> list[float]:
    buffer = [0.0] * int(1.8 * SAMPLE_RATE)
    notes = [("C6", 0.0), ("E6", 0.09), ("G6", 0.18), ("C7", 0.27), ("G6", 0.4)]
    for name, offset in notes:
        add_bell(buffer, offset, note_freq(name), 1.3, 0.12)
    return buffer


if __name__ == "__main__":
    print("Đang tạo tài nguyên âm thanh…")
    save_wav("birthday.wav", birthday_song())
    save_wav("owl.wav", owl_hoot())
    save_wav("paper.wav", paper_swoosh())
    save_wav("sparkle.wav", sparkle_chime())
    print("Xong.")
