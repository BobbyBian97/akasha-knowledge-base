import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from deploy import deploy


class LoadConfigTests(unittest.TestCase):
    def _write_config(self, path: Path, **overrides) -> None:
        data = {
            "host": "example.com",
            "port": 22,
            "user": "deploy",
            "key": str(path.parent / "id_test"),
            "remote_root": "/var/www/akasha",
            "site_url": "https://akasha.example.com/",
        }
        data.update(overrides)
        path.write_text(json.dumps(data), encoding="utf-8")

    def test_rejects_missing_fields(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            config_path = Path(tmp) / "deploy.local.json"
            config_path.write_text(json.dumps({"host": "example.com"}), encoding="utf-8")
            with self.assertRaises(SystemExit):
                deploy.load_config(config_path)

    def test_rejects_missing_key_file(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            config_path = Path(tmp) / "deploy.local.json"
            self._write_config(config_path)
            with self.assertRaises(SystemExit):
                deploy.load_config(config_path)

    def test_accepts_valid_config(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            config_path = Path(tmp) / "deploy.local.json"
            self._write_config(config_path)
            (Path(tmp) / "id_test").write_text("dummy", encoding="utf-8")
            config = deploy.load_config(config_path)
            self.assertEqual(config["host"], "example.com")
            self.assertTrue(Path(config["key"]).is_absolute())


class MakeArchiveTests(unittest.TestCase):
    def test_archive_contains_site_files_with_posix_paths(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp) / "_site"
            (site / "assets").mkdir(parents=True)
            (site / "index.html").write_text("<h1>ok</h1>", encoding="utf-8")
            (site / "assets" / "x.txt").write_text("x", encoding="utf-8")
            archive = Path(tmp) / "site.tar.gz"
            deploy.make_archive(site, archive)
            with tarfile.open(archive, "r:gz") as tar:
                names = set(tar.getnames())
            self.assertEqual(names, {"index.html", "assets/x.txt"})

    def test_requires_index_html(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp) / "_site"
            site.mkdir()
            with self.assertRaises(SystemExit):
                deploy.make_archive(site, Path(tmp) / "site.tar.gz")


class RemoteCommandTests(unittest.TestCase):
    def test_switches_symlink_and_keeps_three_releases(self) -> None:
        config = {"remote_root": "/var/www/akasha"}
        command = deploy.remote_deploy_command(config, "20261213-160000")
        self.assertIn("/var/www/akasha/releases/20261213-160000", command)
        self.assertIn(
            "ln -sfn /var/www/akasha/releases/20261213-160000 /var/www/akasha/current",
            command,
        )
        self.assertIn("tail -n +4", command)
