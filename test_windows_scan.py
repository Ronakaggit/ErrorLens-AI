from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from windows_scan import digest, scan


class ScanTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "sample file.txt"
        self.path.write_bytes(b"fixture")

    @patch("windows_scan.subprocess.run")
    def test_clean(self, run):
        self.assertEqual(scan(self.path), digest(self.path))
        self.assertTrue(run.call_args.kwargs["check"])
        self.assertIn(str(self.path), run.call_args.args[0])

    @patch("windows_scan.subprocess.run")
    def test_errors_stop_build(self, run):
        for error in (FileNotFoundError(), subprocess.TimeoutExpired("scan", 120),
                      subprocess.CalledProcessError(2, "scan")):
            with self.subTest(error=error), self.assertRaises(type(error)):
                run.side_effect = error
                scan(self.path)

    @patch("windows_scan.subprocess.run")
    def test_changed_file(self, run):
        run.side_effect = lambda *args, **kwargs: self.path.write_bytes(b"changed")
        with self.assertRaises(RuntimeError):
            scan(self.path)
