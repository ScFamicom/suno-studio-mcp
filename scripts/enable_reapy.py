#!/usr/bin/env python3
"""
Enable the reapy distant API inside REAPER 7+.

Configure REAPER_MCP_VENV_SITE in your environment (or rely on REAPER's
configured Python environment) so `reapy` can be imported cleanly.
"""
import os
import sys

venv_site = os.environ.get("REAPER_MCP_VENV_SITE", "").strip()
if venv_site and venv_site not in sys.path:
    sys.path.insert(0, venv_site)

import reapy

reapy.config.enable_dist_api()
print("reapy distant API enabled. Restart REAPER to finalize the MCP bridge.")
