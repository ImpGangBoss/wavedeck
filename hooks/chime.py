"""Plays one of Wavedeck's chimes: winsound on Windows, else the first player found of afplay, paplay, pw-play and aplay.

Claude Code's own `$.audio.play` has no player in a Windows or Linux terminal, so the notifier calls this there.
"""
import os
import shutil
import subprocess
import sys

PLAYERS = ("afplay", "paplay", "pw-play", "aplay")


def main(path):
    if os.name == "nt":
        import winsound

        winsound.PlaySound(path, winsound.SND_FILENAME | winsound.SND_NODEFAULT)
        return 0
    for player in PLAYERS:
        found = shutil.which(player)
        if found:
            return subprocess.run([found, path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False).returncode
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
