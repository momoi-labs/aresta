from datetime import datetime
import fcntl
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile
import time
import unittest

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
auto = runpy.run_path(SCRIPTS / "aresta-auto")
custom = auto["custom_plan"]
solar = auto["solar_plan"]


def at(day, clock):
    return int(datetime.fromisoformat(f"2026-{day}T{clock}").timestamp())


class Schedule(unittest.TestCase):
    def setUp(self):
        os.environ["TZ"] = "America/Sao_Paulo"
        time.tzset()

    def test_before_between_after_and_exact_minute(self):
        sunrise = (at("11-26", "07:00"), False)
        sunset = (at("11-26", "19:00"), True)
        for clock in ["07:00", "12:00", "18:59"]:
            self.assertEqual(custom("07:00", "19:00", at("11-26", clock)), (sunrise, sunset))
        self.assertEqual(custom("07:00", "19:00", at("11-26", "05:30")), ((at("11-25", "19:00"), True), sunrise))
        for clock in ["19:00", "22:15", "23:30"]:
            self.assertEqual(custom("07:00", "19:00", at("11-26", clock)), (sunset, (at("11-27", "07:00"), False)))

    def test_inverted_schedule(self):
        dark = (at("11-26", "06:00"), True)
        light = (at("11-26", "18:00"), False)
        self.assertEqual(custom("18:00", "06:00", at("11-26", "03:00")), ((at("11-25", "18:00"), False), dark))
        self.assertEqual(custom("18:00", "06:00", at("11-26", "12:00")), (dark, light))
        self.assertEqual(custom("18:00", "06:00", at("11-26", "20:00")), (light, (at("11-27", "06:00"), True)))

    def test_invalid_or_equal_clocks_reset_both(self):
        now = at("11-26", "20:00")
        for light, dark in [("", ""), ("7:00", "19:00"), ("07:00", "24:00"), ("07:60", "19:00"),
                            ("morning", "19:00"), ("09:00", "21"), ("+9:00", "21:00"),
                            ("09:00 ", "21:00"), ("12:00", "12:00")]:
            self.assertEqual(custom(light, dark, now), custom("07:00", "19:00", now), (light, dark))

    def test_minutes(self):
        self.assertEqual(custom("06:45", "21:30", at("11-26", "21:29")),
                         ((at("11-26", "06:45"), False), (at("11-26", "21:30"), True)))

    def test_skipped_hour_preserves_order_and_collapses_ties(self):
        os.environ["TZ"] = "America/New_York"
        time.tzset()
        noon = at("03-08", "12:00")
        moved = at("03-08", "03:30")
        self.assertEqual(custom("02:30", "19:00", noon), ((moved, False), (at("03-08", "19:00"), True)))
        self.assertEqual(custom("02:30", "03:00", at("03-08", "03:15")),
                         ((at("03-07", "03:00"), True), (moved, True)))
        self.assertEqual(custom("02:30", "03:00", noon), ((moved, True), (at("03-09", "02:30"), False)))

    def test_repeated_hour_uses_first_instant(self):
        os.environ["TZ"] = "America/New_York"
        time.tzset()
        first = int(datetime.fromisoformat("2026-11-01T01:30-04:00").timestamp())
        self.assertEqual(custom("01:30", "19:00", first)[0], (first, False))

    def test_solar_events_and_polar_night(self):
        self.assertEqual(solar((0, 0), 21594), ((21594, False), (65228, True)))
        self.assertEqual(solar((0, 0), 65228)[0], (65228, True))
        self.assertEqual(solar((-23.55, -46.63), 1451678400), ((1451636578, False), (1451685387, True)))
        self.assertIsNone(solar((89, 0), 1451678400))

    def test_every_monitor_must_be_covered(self):
        covered = auto["covered"]
        shown = "Monitor DP-1:\nLayer, a: 1, namespace: aresta-transition, pid: 1\n"
        self.assertTrue(covered(shown + shown))
        self.assertFalse(covered(""))
        self.assertFalse(covered(shown + shown.replace("a: 1", "a: 0")))
        self.assertFalse(covered(shown.replace("aresta-transition", "aresta-bar") + shown))


class Auto(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.state = self.home / ".local/state/aresta"
        self.omarchy = self.home / ".local/state/omarchy"
        self.current = self.omarchy / "current"
        self.config = self.home / ".config/aresta/settings.toml"
        self.bin = self.home / ".local/bin"
        package = self.home / ".local/lib/aresta/settings"
        for folder in [self.bin, package, self.config.parent, self.state, self.current]:
            folder.mkdir(parents=True)
        self.wrapper = self.bin / "aresta-settings"
        shutil.copy(SCRIPTS / "aresta-settings", self.wrapper)
        shutil.copy(SCRIPTS / "aresta-auto", package)
        self.env = {"HOME": str(self.home), "PATH": f"{self.bin}:/usr/bin", "TZ": "UTC"}
        self.status = self.state / "auto-status"
        self.done = self.state / "auto-transition"
        self.log = self.home / "log"
        self.log.touch()
        self.command("omarchy-theme-set", 'exit "${FAIL:-0}"')
        self.command("omarchy-plugin-list", """echo '[{"id":"aresta.animations","enabled":true}]'""")
        self.command("hyprctl", 'echo "Monitor DP-1:"; echo "Layer, a: 1, namespace: aresta-transition, pid: 1"')
        self.command("omarchy-shell", "exit 0")
        self.command("curl", 'echo "$GEO"')
        self.configure()

    def command(self, name, code):
        file = self.bin / name
        file.write_text(f'#!/bin/bash\necho "{name} $*" >>"$HOME/log"\n{code}\n')
        file.chmod(0o755)

    def configure(self, slug="night", schedule="custom", extra=""):
        self.config.write_text(f'appearance_auto = true\nappearance_auto_schedule = "{schedule}"\n'
                               f'light_theme = "{slug}"\ndark_theme = "{slug}"\n{extra}')

    def launch(self, *args, success=True):
        result = subprocess.run([self.wrapper, "--auto", *args], env=self.env, capture_output=True, text=True, timeout=5)
        self.assertEqual(result.returncode, 0 if success else 1, result.stderr)
        return result.stderr

    def test_off_dedup_force_and_current_theme(self):
        self.configure(extra="transitions_enabled = false")
        self.launch()
        self.assertRegex(self.status.read_text(), r"^next=\d+\nnext_dark=(true|false)\nschedule=custom\n$")
        self.assertRegex(self.done.read_text(), r"^\d+\n$")
        self.launch()
        self.assertEqual(self.log.read_text(), "omarchy-theme-set night\n")
        self.launch("--force")
        self.assertEqual(self.log.read_text(), "omarchy-theme-set night\n" * 2)
        (self.current / "theme.name").write_text("night\n")
        self.configure()
        self.launch("--force")
        self.assertEqual(self.log.read_text(), "omarchy-theme-set night\n" * 2)
        self.config.unlink()
        self.launch()
        self.assertEqual(self.status.read_text(), "")
        self.assertTrue(self.done.exists())
        self.launch("--force")
        self.assertFalse(self.done.exists())

    def test_failed_switch_thaws_then_retries_with_hook(self):
        hook = self.home / ".config/omarchy/hooks/theme-set.d/aresta-wallpaper"
        hook.parent.mkdir(parents=True)
        hook.write_text('echo "hook $*" >>"$HOME/log"')
        self.configure(extra="wallpaper_keep = false")
        self.env["FAIL"] = "1"
        self.assertIn("omarchy-theme-set", self.launch(success=False))
        self.assertFalse(self.done.exists())
        lines = self.log.read_text().splitlines()
        self.assertEqual(lines[:3], ["omarchy-plugin-list --json", 'hyprctl dispatch hl.dsp.global("aresta:freeze-theme")', "hyprctl layers"])
        self.assertRegex(lines[3], r"^omarchy-shell aresta.animations own \d+-0$")
        self.assertEqual(lines[4:], ["hook night prepare", "omarchy-theme-set night", lines[3].replace("own", "thaw")])
        self.env.pop("FAIL")
        self.command("omarchy-plugin-list", "echo '[]'")
        self.launch()
        self.assertTrue(self.done.exists())
        self.assertEqual(self.log.read_text().splitlines()[-3:], ["omarchy-plugin-list --json", "hook night prepare", "omarchy-theme-set night"])

    def test_pin_staged_and_original_wallpapers(self):
        staged = self.current / "theme/backgrounds/sky.png"
        original = self.home / ".config/omarchy/themes/aresta-light/backgrounds/sky.png"
        for file in [staged, original]:
            file.parent.mkdir(parents=True)
            file.touch()
        (self.current / "background").symlink_to(staged)
        (self.current / "theme.name").write_text("aresta-light")
        for target, expected in [("aresta-dark", staged), ("night", original)]:
            self.configure(slug=target)
            self.launch("--force")
            self.assertEqual((self.omarchy / "theme-backgrounds" / target).read_text(), f"{expected}\n")

    def test_pin_non_utf8_wallpaper(self):
        wallpaper = self.home / os.fsdecode(b"sky-\xff.png")
        wallpaper.touch()
        (self.current / "background").symlink_to(wallpaper)
        self.launch()
        self.assertEqual((self.omarchy / "theme-backgrounds/night").read_bytes(), os.fsencode(wallpaper) + b"\n")
        self.assertIn("omarchy-theme-set night\n", self.log.read_text())

    def test_solar_location_precedence_cache_and_bad_responses(self):
        self.configure(schedule="solar", extra="transitions_enabled = false")
        weather = self.omarchy / "settings/weather.json"
        weather.parent.mkdir()
        cache = self.state / "location.json"
        weather.write_text('{"latitude":0,"longitude":0}')
        cache.write_text('{"latitude":0,"longitude":90}')
        self.launch()
        first = self.status.read_text()
        self.assertIn("schedule=solar", first)
        weather.write_text("invalid")
        self.launch()
        self.assertNotEqual(self.status.read_text(), first)
        self.assertNotIn("curl", self.log.read_text())
        os.utime(cache, (time.time() - 86400,) * 2)
        self.env["GEO"] = '{"latitude":91,"longitude":0}'
        self.launch("--force")
        self.assertEqual(self.status.read_text(), "error=no-location\n")
        self.assertFalse(self.done.exists())
        self.env["GEO"] = '{"latitude":0,"longitude":0}'
        self.launch()
        self.assertEqual(cache.read_text().strip(), self.env["GEO"])
        self.assertIn("schedule=solar", self.status.read_text())
        self.launch()
        self.assertEqual(self.log.read_text().count("curl -fsS --max-time 4 https://geo.omarchy.org/"), 2)

    def test_lock_failure_prevents_preparation(self):
        for name in ["theme-lock", "auto-lock"]:
            (self.state / name).unlink(missing_ok=True)
            (self.state / name).mkdir()
            self.assertIn(name, self.launch(success=False))
            self.assertEqual(self.log.read_text(), "")
            self.assertFalse(self.done.exists())

    def test_disabled_under_theme_lock_cancels_stale_request(self):
        with (self.state / "theme-lock").open("w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with subprocess.Popen([self.wrapper, "--auto"], env=self.env) as child:
                try:
                    deadline = time.monotonic() + 3
                    while not self.status.exists() and time.monotonic() < deadline:
                        time.sleep(0.01)
                    self.assertTrue(self.status.exists())
                    self.config.write_text("appearance_auto = false")
                    with (self.state / "auto-lock").open("a") as other:
                        with self.assertRaises(BlockingIOError):
                            fcntl.flock(other, fcntl.LOCK_EX | fcntl.LOCK_NB)
                finally:
                    fcntl.flock(lock, fcntl.LOCK_UN)
                self.assertEqual(child.wait(timeout=3), 0)
        self.assertEqual(self.log.read_text(), "")
        self.assertFalse(self.done.exists())
        self.configure(extra="transitions_enabled = false")
        self.launch()
        self.assertEqual(self.log.read_text(), "omarchy-theme-set night\n")
        self.assertTrue(self.done.exists())

    def test_last_forced_choice_wins_during_switch(self):
        self.command("omarchy-theme-set", 'while [[ ! -f $HOME/go ]]; do sleep 0.01; done\necho "$1" > "$HOME/.local/state/omarchy/current/theme.name"')
        self.configure(extra="transitions_enabled = false")
        with subprocess.Popen([self.wrapper, "--auto"], env=self.env) as first:
            try:
                deadline = time.monotonic() + 3
                while not self.log.stat().st_size and time.monotonic() < deadline:
                    time.sleep(0.01)
                self.assertEqual(self.log.read_text(), "omarchy-theme-set night\n")
                self.configure("day", extra="transitions_enabled = false")
                second = subprocess.Popen([self.wrapper, "--auto", "--force"], env=self.env)
            finally:
                (self.home / "go").touch()
            self.assertEqual(first.wait(timeout=3), 0)
            self.assertEqual(second.wait(timeout=3), 0)
        self.assertEqual((self.current / "theme.name").read_text(), "day\n")


if __name__ == "__main__":
    unittest.main()
