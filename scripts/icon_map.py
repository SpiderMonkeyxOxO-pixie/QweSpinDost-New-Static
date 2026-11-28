"""Which file in icons/ belongs to each game page. Names differ for the ones listed in ALIASES."""
import re
from pathlib import Path

ALIASES = {
    '007': 'Agent007', '500-Lucky-Gems': 'LuckyGems500', 'Aviator-by-Spribe': 'SpribeAviator',
    'Crazy-Piggies': 'ThreeCrazyPiggies', 'Crazy777-I': 'Crazy777', 'Crazy777-II': 'Crazy7772',
    'Dabanggg': 'Dabangg', 'Lion-Saga': 'LionSagaOdyssey', 'Mega-Fishing': 'MegoFishing',
    'Super-Ace-I': 'AceSuper1', 'Super-Ace-II': 'AceSuper2', 'UNO-Aviator': 'UonoAviator', 'War-Planet': 'WarPlane',
}
key = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())

def icon_map(root):
    icons = {key(p.stem): p for p in (root / 'icons').glob('*.webp')}
    return {p.stem: icons[key(ALIASES.get(p.stem, p.stem))] for p in sorted((root / 'src/content/game-pages').glob('*.json'))}
