"""Paths and order shared by the portrait renderer and the atlas packer."""

from pathlib import Path
import re

SERVICE = Path(__file__).resolve().parents[3]
ASSETS = SERVICE / 'source-code/frontend-web-ux/public/assets'
ATLAS = SERVICE / 'source-code/frontend-web-ux/src/pages/home/roster-portraits.webp'
ROSTER = SERVICE / 'source-code/backend-service/characters.ts'


def character_ids():
    source = ROSTER.read_text(encoding='utf-8')
    table = re.search(r'export const characters\s*=\s*\{(.*?)\}\s*as const', source, re.S)
    if table is None:
        raise ValueError(f'Cannot read characters from {ROSTER}')
    names = re.findall(r'^\s*([a-z][a-z0-9_]*)\s*:', table.group(1), re.M)
    if len(names) != 12 or len(set(names)) != len(names):
        raise ValueError('The 4 by 3 portrait atlas needs 12 unique character IDs')
    return names
