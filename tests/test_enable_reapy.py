"""Offline unit tests for scripts/enable_reapy.py (no REAPER or network required)."""

from pathlib import Path
import runpy
import socket
import sys
import types

import pytest

SCRIPT_PATH = Path(__file__).resolve().parents[1] / "scripts" / "enable_reapy.py"


@pytest.fixture(autouse=True)
def block_network(monkeypatch):
    """Fail fast if any code attempts outbound network socket calls."""

    def _blocked(*args, **kwargs):
        raise RuntimeError("Network access is strictly blocked in offline tests")

    monkeypatch.setattr(socket, "create_connection", _blocked)
    monkeypatch.setattr(socket.socket, "connect", _blocked)


def _install_fake_reapy(monkeypatch):
    calls = []
    fake_reapy = types.ModuleType("reapy")
    fake_config = types.SimpleNamespace(enable_dist_api=lambda: calls.append("called"))
    fake_reapy.config = fake_config
    monkeypatch.setitem(sys.modules, "reapy", fake_reapy)
    return calls


def test_enable_reapy_without_venv_site(monkeypatch, capsys):
    calls = _install_fake_reapy(monkeypatch)
    monkeypatch.delenv("REAPER_MCP_VENV_SITE", raising=False)
    original_path = list(sys.path)

    runpy.run_path(str(SCRIPT_PATH), run_name="__main__")

    assert calls == ["called"]
    assert sys.path == original_path
    out = capsys.readouterr().out
    assert "reapy distant API enabled" in out


def test_enable_reapy_inserts_venv_site_once(monkeypatch, tmp_path, capsys):
    calls = _install_fake_reapy(monkeypatch)
    site_dir = str(tmp_path / "site-packages")
    monkeypatch.setenv("REAPER_MCP_VENV_SITE", f"  {site_dir}  ")
    monkeypatch.setattr(sys, "path", list(sys.path))

    runpy.run_path(str(SCRIPT_PATH), run_name="__main__")
    assert calls == ["called"]
    assert sys.path[0] == site_dir

    # Re-running with the same path already in sys.path must not duplicate it
    runpy.run_path(str(SCRIPT_PATH), run_name="__main__")
    assert sys.path.count(site_dir) == 1
    assert "reapy distant API enabled" in capsys.readouterr().out
